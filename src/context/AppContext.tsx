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
  AccessRole,
  ActiveTimer,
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
import {
  ACCESS_ROLE_META,
  generateId,
  getInitials,
  hashPassword,
  isOverdue,
  STATUS_META,
  toISODate,
} from '../utils/helpers';
import {
  canAssignTaskInProject,
  canComment,
  canCreateProject,
  canCreateTaskInProject,
  canDeleteMember,
  canDeleteProject,
  canDeleteTask,
  canEditMember,
  canEditProject,
  canEditTask,
  canExportData,
  canImportOrResetData,
  canManageMembers,
  canMoveTask,
  canTransferProjectOwner,
  getAssignableRoles,
} from '../utils/permissions';

const DATA_STORAGE_KEY = 'qlcv_pro_data_v1';
const THEME_STORAGE_KEY = 'qlcv_pro_theme';
const SESSION_STORAGE_KEY = 'qlcv_pro_session_v1';
const TIMER_STORAGE_KEY = 'qlcv_pro_timer_v1';
const NOTIF_READ_STORAGE_KEY = 'qlcv_pro_notif_read_v1';

export const DEFAULT_FILTERS: FilterState = {
  search: '',
  priority: 'all',
  status: 'all',
  assigneeId: 'all',
  tag: 'all',
  onlyOverdue: false,
  onlyMine: false,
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
  ownerId?: string;
  memberIds?: string[];
}

export interface MemberInput {
  name: string;
  role: string;
  accessRole?: AccessRole;
  email?: string;
  password?: string;
  color: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: string;
  accessRole: AccessRole;
  color: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface AppContextValue {
  data: AppData;
  projects: Project[];
  tasks: Task[];
  members: Member[];
  activities: ActivityLog[];
  currentUser: Member | null;
  login: (email: string, password: string) => AuthResult;
  loginAsMember: (memberId: string) => void;
  register: (input: RegisterInput) => AuthResult;
  logout: () => void;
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
  addTask: (input: TaskInput) => Task | null;
  updateTask: (id: string, patch: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  moveTaskStatus: (id: string, newStatus: TaskStatus) => void;
  reorderTaskInColumn: (activeId: string, overId: string) => void;
  duplicateTask: (taskId: string) => Task | null;
  bulkUpdateTasks: (taskIds: string[], patch: Partial<Task>) => void;
  bulkDeleteTasks: (taskIds: string[]) => void;
  activeTimer: ActiveTimer | null;
  startTimer: (taskId: string) => void;
  stopTimer: () => void;
  readNotificationIds: string[];
  markNotificationsRead: (ids: string[]) => void;
  updateOwnProfile: (patch: {
    name: string;
    role: string;
    color: string;
    currentPassword?: string;
    newPassword?: string;
  }) => AuthResult;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addComment: (taskId: string, content: string, authorId?: string) => void;
  addProject: (input: ProjectInput) => Project | null;
  updateProject: (id: string, patch: Partial<ProjectInput>) => void;
  deleteProject: (id: string) => void;
  addMember: (input: MemberInput) => Member | null;
  updateMember: (id: string, patch: Partial<MemberInput>) => void;
  deleteMember: (id: string) => void;
  exportDataJSON: () => void;
  importDataJSON: (jsonString: string) => boolean;
  resetToSeedData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LEGACY_ROLE_MAP: Record<string, { accessRole: AccessRole; email: string }> = {
  mem_1: { accessRole: 'admin', email: 'minhanh@qlcv.vn' },
  mem_2: { accessRole: 'manager', email: 'quocbao@qlcv.vn' },
  mem_3: { accessRole: 'member', email: 'thaonguyen@qlcv.vn' },
  mem_4: { accessRole: 'viewer', email: 'hoangnam@qlcv.vn' },
};

function migrateData(parsed: Partial<AppData>): AppData {
  const defaultHash = hashPassword('123456');
  const members: Member[] = (parsed.members ?? []).map((m, idx) => {
    const legacy = LEGACY_ROLE_MAP[m.id];
    const accessRole: AccessRole =
      m.accessRole ?? legacy?.accessRole ?? (idx === 0 ? 'admin' : 'member');
    const email =
      m.email?.trim() ||
      legacy?.email ||
      `${m.id.toLowerCase()}@qlcv.vn`;
    return {
      ...m,
      accessRole,
      email,
      passwordHash: m.passwordHash ?? defaultHash,
      initials: m.initials || getInitials(m.name),
    };
  });

  const allMemberIds = members.map((m) => m.id);
  const projects: Project[] = (parsed.projects ?? []).map((p) => {
    const ownerId =
      p.ownerId ?? (p.id === 'proj_marketing' ? 'mem_2' : members[0]?.id ?? 'mem_1');
    const rawMembers = Array.isArray(p.memberIds) ? p.memberIds : allMemberIds;
    const memberIds = Array.from(new Set([ownerId, ...rawMembers]));
    return {
      ...p,
      ownerId,
      memberIds,
    };
  });

  const tasks: Task[] = (parsed.tasks ?? []).map((t) => ({
    ...t,
    startDate: t.startDate ?? null,
    createdById: t.createdById ?? 'mem_1',
    loggedMinutes: t.loggedMinutes ?? 0,
  }));

  return {
    projects,
    tasks,
    members,
    activities: Array.isArray(parsed.activities) ? parsed.activities : [],
  };
}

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
        return migrateData(parsed);
      }
    }
  } catch {
    // Fallback to seed data if storage is corrupted
  }
  return createSeedData();
}

function loadInitialSession(): string | null {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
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

function loadInitialTimer(): ActiveTimer | null {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveTimer>;
    if (parsed.taskId && typeof parsed.startedAt === 'number') {
      return { taskId: parsed.taskId, startedAt: parsed.startedAt };
    }
  } catch {
    // Ignore
  }
  return null;
}

function loadReadNotifications(): string[] {
  try {
    const raw = localStorage.getItem(NOTIF_READ_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(loadInitialData);
  const [currentUserId, setCurrentUserId] = useState<string | null>(loadInitialSession);
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(loadInitialTimer);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(
    loadReadNotifications
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [activeView, setActiveView] = useState<ViewMode>('kanban');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = useMemo(
    () => data.members.find((m) => m.id === currentUserId) ?? null,
    [data.members, currentUserId]
  );

  useEffect(() => {
    try {
      localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [data]);

  useEffect(() => {
    try {
      if (currentUserId) {
        localStorage.setItem(SESSION_STORAGE_KEY, currentUserId);
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [currentUserId]);

  useEffect(() => {
    try {
      if (activeTimer) {
        localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(activeTimer));
      } else {
        localStorage.removeItem(TIMER_STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
  }, [activeTimer]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTIF_READ_STORAGE_KEY, JSON.stringify(readNotificationIds));
    } catch {
      // Ignore
    }
  }, [readNotificationIds]);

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

  const deny = useCallback(() => {
    notify('Bạn không có quyền thực hiện thao tác này', 'error');
  }, [notify]);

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
    actorId: string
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

  const login = useCallback(
    (email: string, password: string): AuthResult => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
      }
      const member = data.members.find(
        (m) => (m.email ?? '').trim().toLowerCase() === cleanEmail
      );
      if (!member) {
        return { ok: false, error: 'Email chưa được đăng ký trong hệ thống.' };
      }
      const hashed = hashPassword(password);
      if (member.passwordHash && member.passwordHash !== hashed) {
        return { ok: false, error: 'Mật khẩu không chính xác.' };
      }
      setCurrentUserId(member.id);
      setFilters(DEFAULT_FILTERS);
      setSelectedProjectId(null);
      notify(
        `Chào mừng ${member.name} (${ACCESS_ROLE_META[member.accessRole].label})`
      );
      return { ok: true };
    },
    [data.members, notify]
  );

  const loginAsMember = useCallback(
    (memberId: string) => {
      const member = data.members.find((m) => m.id === memberId);
      if (!member) return;
      setCurrentUserId(member.id);
      setFilters(DEFAULT_FILTERS);
      setSelectedProjectId(null);
      notify(
        `Đã đăng nhập với ${member.name} (${ACCESS_ROLE_META[member.accessRole].label})`
      );
    },
    [data.members, notify]
  );

  const register = useCallback(
    (input: RegisterInput): AuthResult => {
      const cleanName = input.name.trim();
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanName) {
        return { ok: false, error: 'Vui lòng nhập họ và tên.' };
      }
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Email không hợp lệ.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Mật khẩu cần tối thiểu 6 ký tự.' };
      }
      const exists = data.members.some(
        (m) => (m.email ?? '').trim().toLowerCase() === cleanEmail
      );
      if (exists) {
        return { ok: false, error: 'Email này đã tồn tại. Vui lòng đăng nhập.' };
      }

      const newMember: Member = {
        id: generateId('mem'),
        name: cleanName,
        role: input.role.trim() || 'Thành viên',
        accessRole: input.accessRole,
        email: cleanEmail,
        passwordHash: hashPassword(input.password),
        initials: getInitials(cleanName),
        color: input.color,
      };

      setData((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
        activities: recordActivity(
          prev.activities,
          'đã đăng ký tài khoản mới',
          newMember.name,
          newMember.id
        ),
      }));
      setCurrentUserId(newMember.id);
      setFilters(DEFAULT_FILTERS);
      setSelectedProjectId(null);
      notify(`Đăng ký thành công! Xin chào ${newMember.name}`);
      return { ok: true };
    },
    [data.members, notify]
  );

  const logout = useCallback(() => {
    setActiveTimer(null);
    setCurrentUserId(null);
    setFilters(DEFAULT_FILTERS);
    setSelectedProjectId(null);
    notify('Đã đăng xuất khỏi hệ thống', 'info');
  }, [notify]);

  const addTask = useCallback(
    (input: TaskInput): Task | null => {
      const project = data.projects.find((p) => p.id === input.projectId) ?? null;
      if (!canCreateTaskInProject(currentUser, project)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      const nowIso = new Date().toISOString();
      const safeAssigneeId = canAssignTaskInProject(currentUser, project)
        ? input.assigneeId
        : actorId;

      const newTask: Task = {
        id: generateId('task'),
        ...input,
        assigneeId: safeAssigneeId,
        createdById: actorId,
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
          actorId
        ),
      }));
      notify(`Đã tạo "${newTask.title}"`);
      return newTask;
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const updateTask = useCallback(
    (id: string, patch: Partial<Task>) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canEditTask(currentUser, target, project)) {
        deny();
        return;
      }
      if (
        patch.assigneeId !== undefined &&
        patch.assigneeId !== target.assigneeId &&
        !canAssignTaskInProject(currentUser, project)
      ) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                ...patch,
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
        activities: recordActivity(
          prev.activities,
          'đã cập nhật',
          patch.title ?? target.title,
          actorId
        ),
      }));
      notify('Đã lưu thay đổi công việc');
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const deleteTask = useCallback(
    (id: string) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canDeleteTask(currentUser, target, project)) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
        activities: recordActivity(
          prev.activities,
          'đã xóa công việc',
          target.title,
          actorId
        ),
      }));
      notify('Đã xóa công việc', 'info');
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const moveTaskStatus = useCallback(
    (id: string, newStatus: TaskStatus) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target || target.status === newStatus) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canMoveTask(currentUser, target, project)) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status: newStatus,
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
        activities: recordActivity(
          prev.activities,
          `đã chuyển sang ${STATUS_META[newStatus].label}`,
          target.title,
          actorId
        ),
      }));
      notify(`Đã chuyển sang "${STATUS_META[newStatus].label}"`);
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const reorderTaskInColumn = useCallback(
    (activeId: string, overId: string) => {
      if (activeId === overId) return;
      const activeTask = data.tasks.find((t) => t.id === activeId);
      const overTask = data.tasks.find((t) => t.id === overId);
      if (!activeTask || !overTask || activeTask.status !== overTask.status) return;
      const project = data.projects.find((p) => p.id === activeTask.projectId) ?? null;
      if (!canMoveTask(currentUser, activeTask, project)) {
        deny();
        return;
      }

      setData((prev) => {
        const colTasks = prev.tasks
          .filter((t) => t.status === activeTask.status)
          .sort((a, b) => a.order - b.order);
        const oldIdx = colTasks.findIndex((t) => t.id === activeId);
        const newIdx = colTasks.findIndex((t) => t.id === overId);
        if (oldIdx === -1 || newIdx === -1) return prev;

        const reordered = [...colTasks];
        const [moved] = reordered.splice(oldIdx, 1);
        reordered.splice(newIdx, 0, moved);
        const orderMap = new Map<string, number>();
        reordered.forEach((t, idx) => orderMap.set(t.id, idx));

        return {
          ...prev,
          tasks: prev.tasks.map((t) =>
            orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t
          ),
        };
      });
    },
    [currentUser, data.tasks, deny]
  );

  const duplicateTask = useCallback(
    (taskId: string): Task | null => {
      const source = data.tasks.find((t) => t.id === taskId);
      if (!source) return null;
      const project = data.projects.find((p) => p.id === source.projectId) ?? null;
      if (!canCreateTaskInProject(currentUser, project)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      const nowIso = new Date().toISOString();
      const cloned: Task = {
        ...source,
        id: generateId('task'),
        title: `${source.title} (Bản sao)`,
        createdById: actorId,
        assigneeId: canAssignTaskInProject(currentUser, project)
          ? source.assigneeId
          : actorId,
        loggedMinutes: 0,
        comments: [],
        subtasks: source.subtasks.map((s) => ({
          ...s,
          id: generateId('sub'),
          completed: false,
        })),
        order: data.tasks.filter((t) => t.status === source.status).length,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setData((prev) => ({
        ...prev,
        tasks: [cloned, ...prev.tasks],
        activities: recordActivity(prev.activities, 'đã nhân bản công việc', cloned.title, actorId),
      }));
      notify(`Đã nhân bản "${source.title}"`);
      return cloned;
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const bulkUpdateTasks = useCallback(
    (taskIds: string[], patch: Partial<Task>) => {
      const idSet = new Set(taskIds);
      const editableIds = new Set(
        data.tasks
          .filter((t) => {
            if (!idSet.has(t.id)) return false;
            const proj = data.projects.find((p) => p.id === t.projectId) ?? null;
            if (!canEditTask(currentUser, t, proj)) return false;
            if (patch.assigneeId !== undefined && !canAssignTaskInProject(currentUser, proj)) {
              return false;
            }
            return true;
          })
          .map((t) => t.id)
      );
      if (editableIds.size === 0) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          editableIds.has(t.id) ? { ...t, ...patch, updatedAt: nowIso } : t
        ),
        activities: recordActivity(
          prev.activities,
          `đã cập nhật hàng loạt ${editableIds.size} công việc`,
          Object.keys(patch).join(', '),
          actorId
        ),
      }));
      notify(`Đã cập nhật ${editableIds.size} công việc`);
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const bulkDeleteTasks = useCallback(
    (taskIds: string[]) => {
      const idSet = new Set(taskIds);
      const deletableIds = new Set(
        data.tasks
          .filter((t) => {
            if (!idSet.has(t.id)) return false;
            const proj = data.projects.find((p) => p.id === t.projectId) ?? null;
            return canDeleteTask(currentUser, t, proj);
          })
          .map((t) => t.id)
      );
      if (deletableIds.size === 0) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => !deletableIds.has(t.id)),
        activities: recordActivity(
          prev.activities,
          'đã xóa hàng loạt',
          `${deletableIds.size} công việc`,
          actorId
        ),
      }));
      notify(`Đã xóa ${deletableIds.size} công việc`, 'info');
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const stopTimer = useCallback(() => {
    if (!activeTimer) return;
    const elapsedSec = Math.floor((Date.now() - activeTimer.startedAt) / 1000);
    const addedMinutes = elapsedSec >= 15 ? Math.max(1, Math.round(elapsedSec / 60)) : 0;
    const target = data.tasks.find((t) => t.id === activeTimer.taskId);
    const project = target
      ? data.projects.find((p) => p.id === target.projectId) ?? null
      : null;
    setActiveTimer(null);

    if (target && addedMinutes > 0 && canEditTask(currentUser, target, project)) {
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === target.id
            ? {
                ...t,
                loggedMinutes: (t.loggedMinutes ?? 0) + addedMinutes,
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
        activities: recordActivity(
          prev.activities,
          `đã ghi nhận ${addedMinutes} phút làm việc cho`,
          target.title,
          actorId
        ),
      }));
      notify(`Đã lưu ${addedMinutes} phút vào "${target.title}"`);
    } else {
      notify('Đã dừng bấm giờ', 'info');
    }
  }, [activeTimer, currentUser, data.projects, data.tasks, notify]);

  const startTimer = useCallback(
    (taskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      const project = target
        ? data.projects.find((p) => p.id === target.projectId) ?? null
        : null;
      if (!target || !canEditTask(currentUser, target, project)) {
        deny();
        return;
      }
      if (activeTimer && activeTimer.taskId !== taskId) {
        stopTimer();
      }
      setActiveTimer({ taskId, startedAt: Date.now() });
      notify(`Đang bấm giờ: "${target.title}"`, 'info');
    },
    [activeTimer, currentUser, data.projects, data.tasks, deny, notify, stopTimer]
  );

  const markNotificationsRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...ids])).slice(-100));
  }, []);

  const updateOwnProfile = useCallback(
    (patch: {
      name: string;
      role: string;
      color: string;
      currentPassword?: string;
      newPassword?: string;
    }): AuthResult => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const cleanName = patch.name.trim();
      if (!cleanName) return { ok: false, error: 'Họ và tên không được để trống.' };

      let nextPasswordHash = currentUser.passwordHash;
      if (patch.newPassword && patch.newPassword.length > 0) {
        if (patch.newPassword.length < 6) {
          return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
        }
        if (
          currentUser.passwordHash &&
          hashPassword(patch.currentPassword ?? '') !== currentUser.passwordHash
        ) {
          return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
        }
        nextPasswordHash = hashPassword(patch.newPassword);
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === currentUser.id
            ? {
                ...m,
                name: cleanName,
                role: patch.role.trim() || m.role,
                color: patch.color,
                initials: getInitials(cleanName),
                passwordHash: nextPasswordHash,
              }
            : m
        ),
      }));
      notify('Đã cập nhật hồ sơ cá nhân');
      return { ok: true };
    },
    [currentUser, notify]
  );

  const toggleSubtask = useCallback(
    (taskId: string, subtaskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canEditTask(currentUser, target, project)) {
        deny();
        return;
      }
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
    },
    [currentUser, data.tasks, deny]
  );

  const addComment = useCallback(
    (taskId: string, content: string, authorId?: string) => {
      if (!canComment(currentUser)) {
        deny();
        return;
      }
      const trimmed = content.trim();
      if (!trimmed) return;
      const actorId = currentUser?.id ?? authorId ?? 'mem_1';
      setData((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return prev;
        const newComment = {
          id: generateId('cmt'),
          authorId: actorId,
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
          activities: recordActivity(
            prev.activities,
            'đã bình luận vào',
            target.title,
            actorId
          ),
        };
      });
      notify('Đã thêm bình luận');
    },
    [currentUser, deny, notify]
  );

  const addProject = useCallback(
    (input: ProjectInput): Project | null => {
      if (!canCreateProject(currentUser)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      const ownerId =
        input.ownerId && canTransferProjectOwner(currentUser) ? input.ownerId : actorId;
      const memberIds = Array.from(new Set([ownerId, ...(input.memberIds ?? [])]));
      const newProject: Project = {
        id: generateId('proj'),
        name: input.name,
        description: input.description,
        color: input.color,
        ownerId,
        memberIds,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        projects: [...prev.projects, newProject],
        activities: recordActivity(
          prev.activities,
          'đã tạo dự án mới',
          newProject.name,
          actorId
        ),
      }));
      notify(`Đã tạo dự án "${newProject.name}"`);
      return newProject;
    },
    [currentUser, deny, notify]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<ProjectInput>) => {
      const target = data.projects.find((p) => p.id === id);
      if (!target) return;
      if (!canEditProject(currentUser, target)) {
        deny();
        return;
      }
      const nextOwnerId =
        patch.ownerId && canTransferProjectOwner(currentUser)
          ? patch.ownerId
          : target.ownerId;
      const rawMembers = patch.memberIds ?? target.memberIds;
      const nextMemberIds = Array.from(new Set([nextOwnerId, ...rawMembers]));

      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) =>
          p.id === id
            ? {
                ...p,
                name: patch.name ?? p.name,
                description: patch.description ?? p.description,
                color: patch.color ?? p.color,
                ownerId: nextOwnerId,
                memberIds: nextMemberIds,
              }
            : p
        ),
      }));
      notify('Đã cập nhật dự án');
    },
    [currentUser, data.projects, deny, notify]
  );

  const deleteProject = useCallback(
    (id: string) => {
      const target = data.projects.find((p) => p.id === id);
      if (!target) return;
      if (!canDeleteProject(currentUser, target)) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => {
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
          activities: recordActivity(
            prev.activities,
            'đã xóa dự án',
            target.name,
            actorId
          ),
        };
      });
      setSelectedProjectId((curr) => (curr === id ? null : curr));
      notify('Đã xóa dự án (các công việc đã được chuyển về dự án mặc định)', 'info');
    },
    [currentUser, data.projects, deny, notify]
  );

  const addMember = useCallback(
    (input: MemberInput): Member | null => {
      if (!canManageMembers(currentUser)) {
        deny();
        return null;
      }
      const allowedRoles = getAssignableRoles(currentUser);
      const requestedRole = input.accessRole ?? 'member';
      const safeAccessRole: AccessRole = allowedRoles.includes(requestedRole)
        ? requestedRole
        : 'member';

      const cleanEmail = input.email?.trim().toLowerCase();
      if (
        cleanEmail &&
        data.members.some((m) => (m.email ?? '').toLowerCase() === cleanEmail)
      ) {
        notify('Email thành viên đã tồn tại', 'error');
        return null;
      }

      const actorId = currentUser?.id ?? 'mem_1';
      const newMember: Member = {
        id: generateId('mem'),
        name: input.name.trim(),
        role: input.role.trim() || 'Thành viên',
        accessRole: safeAccessRole,
        email: cleanEmail || undefined,
        passwordHash: hashPassword(input.password?.trim() || '123456'),
        initials: getInitials(input.name),
        color: input.color,
      };
      setData((prev) => ({
        ...prev,
        members: [...prev.members, newMember],
        activities: recordActivity(
          prev.activities,
          'đã thêm thành viên',
          newMember.name,
          actorId
        ),
      }));
      notify(`Đã thêm thành viên "${newMember.name}"`);
      return newMember;
    },
    [currentUser, data.members, deny, notify]
  );

  const updateMember = useCallback(
    (id: string, patch: Partial<MemberInput>) => {
      const target = data.members.find((m) => m.id === id);
      if (!target) return;
      if (!canEditMember(currentUser, target)) {
        deny();
        return;
      }
      const allowedRoles = getAssignableRoles(currentUser);
      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) => {
          if (m.id !== id) return m;
          const nextName = patch.name !== undefined ? patch.name.trim() : m.name;
          const nextAccessRole =
            patch.accessRole && allowedRoles.includes(patch.accessRole)
              ? patch.accessRole
              : m.accessRole;
          return {
            ...m,
            name: nextName,
            role: patch.role !== undefined ? patch.role.trim() || 'Thành viên' : m.role,
            accessRole: nextAccessRole,
            email:
              patch.email !== undefined
                ? patch.email.trim().toLowerCase() || undefined
                : m.email,
            passwordHash: patch.password?.trim()
              ? hashPassword(patch.password.trim())
              : m.passwordHash,
            color: patch.color ?? m.color,
            initials: getInitials(nextName),
          };
        }),
      }));
      notify('Đã cập nhật thông tin thành viên');
    },
    [currentUser, data.members, deny, notify]
  );

  const deleteMember = useCallback(
    (id: string) => {
      const target = data.members.find((m) => m.id === id);
      if (!target) return;
      if (!canDeleteMember(currentUser, target)) {
        deny();
        return;
      }
      const actorId = currentUser?.id ?? 'mem_1';
      setData((prev) => {
        const remainingMembers = prev.members.filter((m) => m.id !== id);
        const fallbackOwner =
          remainingMembers.find((m) => m.accessRole === 'admin')?.id ??
          remainingMembers[0]?.id ??
          actorId;
        return {
          ...prev,
          members: remainingMembers,
          projects: prev.projects.map((p) => {
            const nextOwnerId = p.ownerId === id ? fallbackOwner : p.ownerId;
            const nextMemberIds = Array.from(
              new Set([nextOwnerId, ...p.memberIds.filter((mid) => mid !== id)])
            );
            return { ...p, ownerId: nextOwnerId, memberIds: nextMemberIds };
          }),
          tasks: prev.tasks.map((t) =>
            t.assigneeId === id ? { ...t, assigneeId: null } : t
          ),
          activities: recordActivity(
            prev.activities,
            'đã xóa thành viên',
            target.name,
            actorId
          ),
        };
      });
      setFilters((prev) =>
        prev.assigneeId === id ? { ...prev, assigneeId: 'all' } : prev
      );
      notify('Đã xóa thành viên (các công việc đã chuyển sang Chưa giao)', 'info');
    },
    [currentUser, data.members, deny, notify]
  );

  const exportDataJSON = useCallback(() => {
    if (!canExportData(currentUser)) {
      deny();
      return;
    }
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qlcv-backup-${toISODate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Đã xuất file sao lưu JSON');
  }, [currentUser, data, deny, notify]);

  const importDataJSON = useCallback(
    (jsonString: string): boolean => {
      if (!canImportOrResetData(currentUser)) {
        deny();
        return false;
      }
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
        setData(migrateData(parsed));
        setSelectedProjectId(null);
        notify('Đã nhập dữ liệu thành công');
        return true;
      } catch {
        notify('Không thể đọc file JSON', 'error');
        return false;
      }
    },
    [currentUser, deny, notify]
  );

  const resetToSeedData = useCallback(() => {
    if (!canImportOrResetData(currentUser)) {
      deny();
      return;
    }
    const seed = createSeedData();
    setData(seed);
    setCurrentUserId(seed.members[0]?.id ?? null);
    setSelectedProjectId(null);
    setFilters(DEFAULT_FILTERS);
    notify('Đã khôi phục dữ liệu mẫu ban đầu', 'info');
  }, [currentUser, deny, notify]);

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
      if (
        filters.onlyMine &&
        currentUser &&
        task.assigneeId !== currentUser.id &&
        task.createdById !== currentUser.id
      ) {
        return false;
      }
      if (query) {
        const haystack = [task.title, task.description, ...task.tags].join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [data.tasks, selectedProjectId, filters, currentUser]);

  const value: AppContextValue = {
    data,
    projects: data.projects,
    tasks: data.tasks,
    members: data.members,
    activities: data.activities,
    currentUser,
    login,
    loginAsMember,
    register,
    logout,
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
    reorderTaskInColumn,
    duplicateTask,
    bulkUpdateTasks,
    bulkDeleteTasks,
    activeTimer,
    startTimer,
    stopTimer,
    readNotificationIds,
    markNotificationsRead,
    updateOwnProfile,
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
