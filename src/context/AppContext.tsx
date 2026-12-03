import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { createSeedData } from '../data/seedData';
import type {
  ActivityLog,
  AppData,
  FilterState,
  Member,
  Project,
  Task,
  TaskStatus,
  ToastMessage,
  ViewMode,
} from '../types/task';
import { generateId, getInitials, isOverdue, STATUS_META, toISODate } from '../utils/helpers';

const DATA_STORAGE_KEY = 'qlcv_pro_data_v1';
const THEME_STORAGE_KEY = 'qlcv_pro_theme';

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  priority: 'all',
  status: 'all',
  assigneeId: 'all',
  tag: 'all',
  onlyOverdue: false,
};

export interface TaskInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: Task['priority'];
  projectId: string;
  assigneeId: string | null;
  startDate?: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  tags: string[];
  subtasks: Task['subtasks'];
}

export interface ProjectInput {
  name: string;
  description: string;
  color: string;
}

export interface MemberInput {
  name: string;
  role: string;
  email?: string;
  color: string;
}

interface AppContextValue {
  data: AppData;
  projects: Project[];
  tasks: Task[];
  members: Member[];
  activities: ActivityLog[];
  filteredTasks: Task[];
  allTags: string[];
  activeView: ViewMode;
  setActiveView: (view: ViewMode) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (message: string, type?: ToastMessage['type']) => void;
  addTask: (input: TaskInput) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  moveTaskStatus: (id: string, newStatus: TaskStatus) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addComment: (taskId: string, content: string, authorId?: string) => void;
  addProject: (input: ProjectInput) => Project;
  updateProject: (id: string, patch: Partial<ProjectInput>) => void;
  deleteProject: (id: string) => void;
  addMember: (input: MemberInput) => Member;
  updateMember: (id: string, patch: Partial<MemberInput>) => void;
  deleteMember: (id: string) => void;
  exportDataJSON: () => void;
  importDataJSON: (jsonString: string) => boolean;
  resetToSeedData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadInitialData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppData>;
      if (
        Array.isArray(parsed.projects) &&
        Array.isArray(parsed.tasks) &&
        Array.isArray(parsed.members)
      ) {
        return {
          projects: parsed.projects,
          tasks: parsed.tasks.map((t) => ({
            ...t,
            startDate: t.startDate ?? null,
          })),
          members: parsed.members,
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        };
      }
    }
  } catch {
    // Fallback to seed data if storage is corrupted
  }
  return createSeedData();
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // Ignore
  }
  return 'light';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(loadInitialData);
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [activeView, setActiveView] = useState<ViewMode>('kanban');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const recordActivity = (
    prevActivities: ActivityLog[],
    action: string,
    targetTitle: string,
    actorId = 'mem_1'
  ): ActivityLog[] => {
    const entry: ActivityLog = {
      id: generateId('act'),
      actorId,
      action,
      targetTitle,
      timestamp: new Date().toISOString(),
    };
    return [entry, ...prevActivities].slice(0, 30);
  };

  const addTask = useCallback(
    (input: TaskInput): Task => {
      const nowIso = new Date().toISOString();
      const newTask: Task = {
        id: generateId('task'),
        ...input,
        comments: [],
        order: data.tasks.filter((t) => t.status === input.status).length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setData((prev) => ({
        ...prev,
        tasks: [newTask, ...prev.tasks],
        activities: recordActivity(
          prev.activities,
          'đã tạo công việc mới',
          newTask.title,
          newTask.assigneeId ?? 'mem_1'
        ),
      }));
      notify(`Đã tạo "${newTask.title}"`);
      return newTask;
    },
    [data.tasks, notify]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        const updatedTask: Task = {
          ...target,
          ...patch,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
          activities: recordActivity(
            prev.activities,
            'đã cập nhật',
            updatedTask.title,
            updatedTask.assigneeId ?? 'mem_1'
          ),
        };
      });
      notify('Đã lưu thay đổi công việc');
    },
    [notify]
  );

  const deleteTask = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target) return prev;
        return {
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== id),
          activities: recordActivity(prev.activities, 'đã xóa công việc', target.title),
        };
      });
      notify('Đã xóa công việc', 'info');
    },
    [notify]
  );

  const moveTaskStatus = useCallback(
    (id: string, newStatus: TaskStatus) => {
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === id);
        if (!target || target.status === newStatus) return prev;
        const updatedTask: Task = {
          ...target,
          status: newStatus,
          updatedAt: new Date().toISOString(),
        };
        return {
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
          activities: recordActivity(
            prev.activities,
            `đã chuyển sang ${STATUS_META[newStatus].label}`,
            target.title,
            target.assigneeId ?? 'mem_1'
          ),
        };
      });
      notify(`Đã chuyển sang "${STATUS_META[newStatus].label}"`);
    },
    [notify]
  );

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          updatedAt: new Date().toISOString(),
          subtasks: task.subtasks.map((s) =>
            s.id === subtaskId ? { ...s, completed: !s.completed } : s
          ),
        };
      }),
    }));
  }, []);

  const addComment = useCallback(
    (taskId: string, content: string, authorId = 'mem_1') => {
      const trimmed = content.trim();
      if (!trimmed) return;
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        const newComment = {
          id: generateId('cmt'),
          authorId,
          content: trimmed,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  comments: [...t.comments, newComment],
                  updatedAt: new Date().toISOString(),
                }
              : t
          ),
          activities: recordActivity(prev.activities, 'đã bình luận vào', target.title, authorId),
        };
      });
      notify('Đã thêm bình luận');
    },
    [notify]
  );

  const addProject = useCallback(
    (input: ProjectInput): Project => {
      const newProject: Project = {
        id: generateId('proj'),
        ...input,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        projects: [...prev.projects, newProject],
        activities: recordActivity(prev.activities, 'đã tạo dự án mới', newProject.name),
      }));
      notify(`Đã tạo dự án "${newProject.name}"`);
      return newProject;
    },
    [notify]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectInput>) => {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      notify('Đã cập nhật dự án');
    },
    [notify]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.projects.find((p) => p.id === id);
        if (!target) return prev;
        const remainingProjects = prev.projects.filter((p) => p.id !== id);
        const fallbackProjectId = remainingProjects[0]?.id ?? null;
        return {
          ...prev,
          projects: remainingProjects,
          tasks: fallbackProjectId
            ? prev.tasks.map((t) =>
                t.projectId === id ? { ...t, projectId: fallbackProjectId } : t
              )
            : prev.tasks.filter((t) => t.projectId !== id),
          activities: recordActivity(prev.activities, 'đã xóa dự án', target.name),
        };
      });
      setSelectedProjectId((curr) => (curr === id ? null : curr));
      notify('Đã xóa dự án (các công việc đã được chuyển về dự án mặc định)', 'info');
    },
    [notify]
  );

  const addMember = useCallback(
    (input: MemberInput): Member => {
      const newMember: Member = {
        id: generateId('mem'),
        name: input.name.trim(),
        role: input.role.trim() || 'Thành viên',
        email: input.email?.trim() || undefined,
        initials: getInitials(input.name),
        color: input.color,
      };
      setData((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
        activities: recordActivity(prev.activities, 'đã thêm thành viên', newMember.name),
      }));
      notify(`Đã thêm thành viên "${newMember.name}"`);
      return newMember;
    },
    [notify]
  );

  const updateMember = useCallback(
    (id: string, patch: Partial<MemberInput>) => {
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) => {
          if (m.id !== id) return m;
          const nextName = patch.name !== undefined ? patch.name.trim() : m.name;
          return {
            ...m,
            ...patch,
            name: nextName,
            role: patch.role !== undefined ? patch.role.trim() || 'Thành viên' : m.role,
            email: patch.email !== undefined ? patch.email.trim() || undefined : m.email,
            initials: getInitials(nextName),
          };
        }),
      }));
      notify('Đã cập nhật thông tin thành viên');
    },
    [notify]
  );

  const deleteMember = useCallback(
    (id: string) => {
      setData((prev) => {
        const target = prev.members.find((m) => m.id === id);
        if (!target) return prev;
        return {
          ...prev,
          members: prev.members.filter((m) => m.id !== id),
          tasks: prev.tasks.map((t) =>
            t.assigneeId === id ? { ...t, assigneeId: null } : t
          ),
          activities: recordActivity(prev.activities, 'đã xóa thành viên', target.name),
        };
      });
      setFilters((prev) =>
        prev.assigneeId === id ? { ...prev, assigneeId: 'all' } : prev
      );
      notify('Đã xóa thành viên (các công việc đã chuyển sang Chưa giao)', 'info');
    },
    [notify]
  );

  const exportDataJSON = useCallback(() => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qlcv-backup-${toISODate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất file sao lưu JSON');
  }, [data, notify]);

  const importDataJSON = useCallback(
    (jsonString: string): boolean => {
      try {
        const parsed = JSON.parse(jsonString) as Partial<AppData>;
        if (
          !Array.isArray(parsed.projects) ||
          !Array.isArray(parsed.tasks) ||
          !Array.isArray(parsed.members)
        ) {
          notify('File JSON không đúng định dạng QLCV Pro', 'error');
          return false;
        }
        setData({
          projects: parsed.projects,
          tasks: parsed.tasks,
          members: parsed.members,
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        });
        setSelectedProjectId(null);
        notify('Đã nhập dữ liệu thành công');
        return true;
      } catch {
        notify('Không thể đọc file JSON', 'error');
        return false;
      }
    },
    [notify]
  );

  const resetToSeedData = useCallback(() => {
    setData(createSeedData());
    setSelectedProjectId(null);
    setFilters(DEFAULT_FILTERS);
    notify('Đã khôi phục dữ liệu mẫu ban đầu', 'info');
  }, [notify]);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    data.tasks.forEach((t) => t.tags.forEach((tag) => tagSet.add(tag)));
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [data.tasks]);

  const filteredTasks = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return data.tasks.filter((task) => {
      if (selectedProjectId && task.projectId !== selectedProjectId) return false;
      if (filters.priority !== 'all' && task.priority !== filters.priority) return false;
      if (filters.status !== 'all' && task.status !== filters.status) return false;
      if (filters.assigneeId !== 'all') {
        if (filters.assigneeId === 'unassigned') {
          if (task.assigneeId !== null) return false;
        } else if (task.assigneeId !== filters.assigneeId) {
          return false;
        }
      }
      if (filters.tag !== 'all' && !task.tags.includes(filters.tag)) return false;
      if (filters.onlyOverdue && !isOverdue(task.dueDate, task.status)) return false;
      if (query) {
        const haystack = [task.title, task.description, ...task.tags].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [data.tasks, selectedProjectId, filters]);

  const value: AppContextValue = {
    data,
    projects: data.projects,
    tasks: data.tasks,
    members: data.members,
    activities: data.activities,
    filteredTasks,
    allTags,
    activeView,
    setActiveView,
    selectedProjectId,
    setSelectedProjectId,
    filters,
    setFilters,
    resetFilters,
    theme,
    toggleTheme,
    toasts,
    dismissToast,
    notify,
    addTask,
    updateTask,
    deleteTask,
    moveTaskStatus,
    toggleSubtask,
    addComment,
    addProject,
    updateProject,
    deleteProject,
    addMember,
    updateMember,
    deleteMember,
    exportDataJSON,
    importDataJSON,
    resetToSeedData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
