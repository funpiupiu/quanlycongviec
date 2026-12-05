import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  mapActivityRow,
  mapProfileRow,
  mapProjectRow,
  mapTaskRow,
  supabase,
  type ActivityRow,
  type ProfileRow,
  type ProjectMemberRow,
  type ProjectRow,
  type TaskRow,
} from '../lib/supabase';
import type {
  AccessRole,
  ActiveTimer,
  ActivityLog,
  AppData,
  FilterState,
  Member,
  Project,
  Task,
  TaskRecurrence,
  TaskStatus,
  ToastMessage,
  ViewMode,
} from '../types/task';
import {
  addDays,
  advanceRecurrenceDate,
  formatDateVN,
  generateId,
  getInitials,
  isOverdue,
  RECURRENCE_META,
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
  canManageAIAccess,
  canMoveTask,
  canTransferProjectOwner,
  getAssignableRoles,
  isAdmin,
} from '../utils/permissions';

const THEME_STORAGE_KEY = 'qlcv_pro_theme';
const TIMER_STORAGE_KEY = 'qlcv_pro_timer_v1';
const NOTIF_READ_STORAGE_KEY = 'qlcv_pro_notif_read_v1';
const TASK_DEPS_STORAGE_KEY = 'qlcv_pro_task_dependencies_v1';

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
  recurrence?: TaskRecurrence;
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
  color: string;
  canUseAI?: boolean;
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
  needsEmailConfirm?: boolean;
}

interface AppContextValue {
  data: AppData;
  projects: Project[];
  tasks: Task[];
  members: Member[];
  activities: ActivityLog[];
  currentUser: Member | null;
  authLoading: boolean;
  syncing: boolean;
  login: (email: string, password: string) => Promise<AuthResult>;
  register: (input: RegisterInput) => Promise<AuthResult>;
  logout: () => Promise<void>;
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
  addTask: (input: TaskInput) => Promise<Task | null>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  moveTaskStatus: (id: string, newStatus: TaskStatus) => Promise<void>;
  reorderTaskInColumn: (activeId: string, overId: string) => Promise<void>;
  duplicateTask: (taskId: string) => Promise<Task | null>;
  bulkUpdateTasks: (taskIds: string[], patch: Partial<Task>) => Promise<void>;
  bulkDeleteTasks: (taskIds: string[]) => Promise<void>;
  activeTimer: ActiveTimer | null;
  startTimer: (taskId: string) => void;
  stopTimer: () => Promise<void>;
  logTaskMinutes: (
    taskId: string,
    minutes: number,
    activityPrefix?: string
  ) => Promise<boolean>;
  togglePinToday: (taskId: string) => Promise<void>;
  readNotificationIds: string[];
  markNotificationsRead: (ids: string[]) => void;
  taskDependencies: Record<string, string[]>;
  setTaskDependencies: (taskId: string, blockerIds: string[]) => void;
  getUnresolvedBlockers: (taskId: string) => Task[];
  updateOwnProfile: (patch: {
    name: string;
    role: string;
    color: string;
    newPassword?: string;
  }) => Promise<AuthResult>;
  toggleSubtask: (taskId: string, subtaskId: string) => Promise<void>;
  addComment: (taskId: string, content: string) => Promise<void>;
  addProject: (input: ProjectInput) => Promise<Project | null>;
  updateProject: (id: string, patch: Partial<ProjectInput>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  updateMember: (id: string, patch: Partial<MemberInput>) => Promise<void>;
  toggleMemberAIAccess: (memberId: string) => Promise<void>;
  deleteMember: (id: string) => Promise<void>;
  exportDataJSON: () => void;
  importDataJSON: (jsonString: string) => Promise<boolean>;
  resetToSeedData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_DATA: AppData = {
  projects: [],
  tasks: [],
  members: [],
  activities: [],
};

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
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [activeTimer, setActiveTimer] = useState<ActiveTimer | null>(loadInitialTimer);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(
    loadReadNotifications
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [activeView, setActiveView] = useState<ViewMode>('today');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [taskDependencies, setTaskDependenciesState] = useState<Record<string, string[]>>(
    () => {
      try {
        const raw = localStorage.getItem(TASK_DEPS_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
      } catch {
        return {};
      }
    }
  );

  const seededRef = useRef(false);

  const currentUser = useMemo(
    () => data.members.find((m) => m.id === currentUserId) ?? null,
    [data.members, currentUserId]
  );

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
    try {
      localStorage.setItem(TASK_DEPS_STORAGE_KEY, JSON.stringify(taskDependencies));
    } catch {
      // Ignore
    }
  }, [taskDependencies]);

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
      }, 3400);
    },
    []
  );

  const deny = useCallback(
    (msg = 'Bạn không có quyền thực hiện thao tác này') => {
      notify(msg, 'error');
    },
    [notify]
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const logActivity = useCallback(
    async (action: string, targetTitle: string, actorId: string) => {
      await supabase.from('activities').insert({
        actor_id: actorId,
        action,
        target_title: targetTitle,
      });
    },
    []
  );

  const seedStarterWorkspace = useCallback(async (ownerId: string) => {
    const now = new Date();
    const { data: insertedProjects, error: projErr } = await supabase
      .from('projects')
      .insert([
        {
          name: 'Phát triển Web App',
          description: 'Xây dựng và tối ưu hệ thống quản lý công việc QLCV Pro',
          color: '#6366f1',
          owner_id: ownerId,
        },
        {
          name: 'Marketing & Tăng trưởng',
          description: 'Chiến dịch ra mắt sản phẩm và nội dung truyền thông',
          color: '#10b981',
          owner_id: ownerId,
        },
      ])
      .select();

    if (projErr || !insertedProjects || insertedProjects.length === 0) return;

    const projWeb = insertedProjects[0];
    const projMkt = insertedProjects[1] ?? projWeb;

    await supabase.from('project_members').insert(
      insertedProjects.map((p) => ({
        project_id: p.id,
        member_id: ownerId,
      }))
    );

    await supabase.from('tasks').insert([
      {
        title: 'Thiết lập quy trình làm việc trên QLCV Pro',
        description: 'Mời thành viên mới đăng ký và phân công nhiệm vụ trong dự án.',
        status: 'in_progress',
        priority: 'high',
        project_id: projWeb.id,
        assignee_id: ownerId,
        created_by_id: ownerId,
        start_date: toISODate(now),
        due_date: toISODate(addDays(now, 3)),
        estimated_hours: 4,
        logged_minutes: 60,
        tags: ['Vận hành', 'Ưu tiên'],
        subtasks: [
          { id: generateId('sub'), title: 'Tạo dự án đầu tiên', completed: true },
          { id: generateId('sub'), title: 'Gửi link mời thành viên đăng ký', completed: false },
        ],
        comments: [],
        position: 0,
      },
      {
        title: 'Lên kế hoạch nội dung tuần này',
        description: 'Chuẩn bị bài viết giới thiệu tính năng mới và lịch đăng bài.',
        status: 'todo',
        priority: 'medium',
        project_id: projMkt.id,
        assignee_id: ownerId,
        created_by_id: ownerId,
        start_date: toISODate(addDays(now, 1)),
        due_date: toISODate(addDays(now, 5)),
        estimated_hours: 3,
        logged_minutes: 0,
        tags: ['Nội dung'],
        subtasks: [],
        comments: [],
        position: 0,
      },
    ]);

    await supabase.from('activities').insert({
      actor_id: ownerId,
      action: 'đã khởi tạo không gian làm việc',
      target_title: projWeb.name,
    });
  }, []);

  const fetchAllData = useCallback(
    async (userIdOverride?: string | null) => {
      const uid = userIdOverride !== undefined ? userIdOverride : currentUserId;
      if (!uid) {
        setData(EMPTY_DATA);
        return;
      }

      setSyncing(true);
      try {
        const [profilesRes, projectsRes, projMembersRes, tasksRes, activitiesRes] =
          await Promise.all([
            supabase.from('profiles').select('*').order('created_at', { ascending: true }),
            supabase.from('projects').select('*').order('created_at', { ascending: true }),
            supabase.from('project_members').select('project_id, member_id'),
            supabase
              .from('tasks')
              .select('*')
              .order('position', { ascending: true })
              .order('created_at', { ascending: false }),
            supabase
              .from('activities')
              .select('*')
              .order('created_at', { ascending: false })
              .limit(30),
          ]);

        if (profilesRes.error) throw profilesRes.error;
        if (projectsRes.error) throw projectsRes.error;
        if (projMembersRes.error) throw projMembersRes.error;
        if (tasksRes.error) throw tasksRes.error;
        if (activitiesRes.error) throw activitiesRes.error;

        const members = (profilesRes.data as ProfileRow[]).map(mapProfileRow);
        const memberMap = new Map<string, string[]>();
        (projMembersRes.data as ProjectMemberRow[]).forEach((pm) => {
          const list = memberMap.get(pm.project_id) ?? [];
          list.push(pm.member_id);
          memberMap.set(pm.project_id, list);
        });

        const projects = (projectsRes.data as ProjectRow[]).map((p) =>
          mapProjectRow(p, memberMap.get(p.id) ?? [])
        );
        const tasks = (tasksRes.data as TaskRow[]).map(mapTaskRow);
        const activities = (activitiesRes.data as ActivityRow[]).map(mapActivityRow);

        // If this is the very first Admin and no projects exist yet, seed starter workspace once
        const me = members.find((m) => m.id === uid);
        if (projects.length === 0 && me?.accessRole === 'admin' && !seededRef.current) {
          seededRef.current = true;
          await seedStarterWorkspace(uid);
          await fetchAllData(uid);
          return;
        }

        setData({ projects, tasks, members, activities });
      } catch (err) {
        console.error('Supabase fetch error:', err);
      } finally {
        setSyncing(false);
      }
    },
    [currentUserId, seedStarterWorkspace]
  );

  // Initialize Auth Session & Listen to Auth State
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data: sessionData }) => {
      if (!mounted) return;
      const uid = sessionData.session?.user?.id ?? null;
      setCurrentUserId(uid);
      if (uid) {
        fetchAllData(uid).finally(() => {
          if (mounted) setAuthLoading(false);
        });
      } else {
        setAuthLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const uid = session?.user?.id ?? null;
      setCurrentUserId(uid);
      if (uid) {
        fetchAllData(uid);
      } else {
        setData(EMPTY_DATA);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchAllData]);

  // Realtime Subscription across all 5 tables
  useEffect(() => {
    if (!currentUserId) return;

    let debounceTimer: number | null = null;
    const scheduleRefresh = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        fetchAllData(currentUserId);
      }, 250);
    };

    const channel = supabase
      .channel('qlcv-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'projects' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'project_members' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'activities' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, fetchAllData]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ email và mật khẩu.' };
      }
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          return {
            ok: false,
            error:
              'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư hoặc tắt "Confirm email" trong Supabase Auth.',
          };
        }
        return { ok: false, error: 'Email hoặc mật khẩu không chính xác.' };
      }
      if (authData.user) {
        setCurrentUserId(authData.user.id);
        await fetchAllData(authData.user.id);
        notify('Đăng nhập thành công!');
      }
      return { ok: true };
    },
    [fetchAllData, notify]
  );

  const register = useCallback(
    async (input: RegisterInput): Promise<AuthResult> => {
      const cleanName = input.name.trim();
      const cleanEmail = input.email.trim().toLowerCase();
      if (!cleanName) return { ok: false, error: 'Vui lòng nhập họ và tên.' };
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { ok: false, error: 'Email không hợp lệ.' };
      }
      if (input.password.length < 6) {
        return { ok: false, error: 'Mật khẩu cần tối thiểu 6 ký tự.' };
      }

      const safeRole: AccessRole =
        input.accessRole === 'admin' ? 'member' : input.accessRole;

      const { data: signUpData, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: input.password,
        options: {
          data: {
            name: cleanName,
            role: input.role.trim() || 'Thành viên',
            access_role: safeRole,
            color: input.color,
          },
        },
      });

      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          return { ok: false, error: 'Email này đã được đăng ký. Vui lòng đăng nhập.' };
        }
        return { ok: false, error: error.message };
      }

      if (signUpData.session && signUpData.user) {
        setCurrentUserId(signUpData.user.id);
        await fetchAllData(signUpData.user.id);
        notify(`Đăng ký thành công! Xin chào ${cleanName}`);
        return { ok: true };
      }

      notify('Đăng ký thành công! Vui lòng kiểm tra email để xác nhận.', 'info');
      return { ok: true, needsEmailConfirm: true };
    },
    [fetchAllData, notify]
  );

  const logout = useCallback(async () => {
    setActiveTimer(null);
    await supabase.auth.signOut();
    setCurrentUserId(null);
    setData(EMPTY_DATA);
    setFilters(DEFAULT_FILTERS);
    setSelectedProjectId(null);
    notify('Đã đăng xuất khỏi hệ thống', 'info');
  }, [notify]);

  const spawnNextRecurringTask = useCallback(
    async (completedTask: Task) => {
      const rec = completedTask.recurrence ?? 'none';
      if (rec === 'none') return;
      const project = data.projects.find((p) => p.id === completedTask.projectId) ?? null;
      if (!canCreateTaskInProject(currentUser, project)) return;

      const nextDue = advanceRecurrenceDate(completedTask.dueDate, rec);
      let nextStart: string | null = nextDue;
      if (completedTask.startDate && completedTask.dueDate) {
        const sParts = completedTask.startDate.split('-').map(Number);
        const dParts = completedTask.dueDate.split('-').map(Number);
        if (
          sParts.length === 3 &&
          dParts.length === 3 &&
          !sParts.some(Number.isNaN) &&
          !dParts.some(Number.isNaN)
        ) {
          const sDate = new Date(sParts[0], sParts[1] - 1, sParts[2]);
          const dDate = new Date(dParts[0], dParts[1] - 1, dParts[2]);
          const spanDays = Math.max(
            0,
            Math.round((dDate.getTime() - sDate.getTime()) / 86400000)
          );
          const nParts = nextDue.split('-').map(Number);
          const nextDueDate = new Date(nParts[0], nParts[1] - 1, nParts[2]);
          nextStart = toISODate(addDays(nextDueDate, -spanDays));
        }
      }

      const resetSubtasks = completedTask.subtasks.map((s) => ({
        id: generateId('sub'),
        title: s.title,
        completed: false,
      }));
      const actorId = currentUser?.id ?? completedTask.createdById ?? '';

      const { data: inserted, error } = await supabase
        .from('tasks')
        .insert({
          title: completedTask.title,
          description: completedTask.description,
          status: 'todo',
          priority: completedTask.priority,
          project_id: completedTask.projectId,
          assignee_id: completedTask.assigneeId,
          created_by_id: actorId,
          start_date: nextStart,
          due_date: nextDue,
          estimated_hours: completedTask.estimatedHours,
          logged_minutes: 0,
          recurrence: rec,
          pinned_today_date: null,
          tags: completedTask.tags,
          subtasks: resetSubtasks,
          comments: [],
          position: 0,
        })
        .select()
        .single();

      if (error || !inserted) return;
      const nextTask = mapTaskRow(inserted as TaskRow);
      setData((prev) => ({ ...prev, tasks: [nextTask, ...prev.tasks] }));
      await logActivity(
        `đã tự tạo kỳ lặp (${RECURRENCE_META[rec].shortLabel})`,
        nextTask.title,
        actorId
      );
      notify(
        `Đã tự tạo kỳ lặp tiếp theo (${formatDateVN(nextDue)}) cho "${completedTask.title}"`,
        'info'
      );
    },
    [currentUser, data.projects, logActivity, notify]
  );

  const addTask = useCallback(
    async (input: TaskInput): Promise<Task | null> => {
      const project = data.projects.find((p) => p.id === input.projectId) ?? null;
      if (!canCreateTaskInProject(currentUser, project)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? '';
      const safeAssigneeId = canAssignTaskInProject(currentUser, project)
        ? input.assigneeId
        : actorId;
      const position = data.tasks.filter((t) => t.status === input.status).length;

      const { data: inserted, error } = await supabase
        .from('tasks')
        .insert({
          title: input.title,
          description: input.description,
          status: input.status,
          priority: input.priority,
          project_id: input.projectId,
          assignee_id: safeAssigneeId,
          created_by_id: actorId,
          start_date: input.startDate || null,
          due_date: input.dueDate || null,
          estimated_hours: input.estimatedHours,
          logged_minutes: 0,
          recurrence: input.recurrence ?? 'none',
          pinned_today_date: null,
          tags: input.tags,
          subtasks: input.subtasks,
          comments: [],
          position,
        })
        .select()
        .single();

      if (error || !inserted) {
        notify(`Không thể tạo công việc: ${error?.message ?? 'Lỗi quyền'}`, 'error');
        return null;
      }

      const newTask = mapTaskRow(inserted as TaskRow);
      setData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      await logActivity('đã tạo công việc mới', newTask.title, actorId);
      notify(`Đã tạo "${newTask.title}"`);
      return newTask;
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify]
  );

  const updateTask = useCallback(
    async (id: string, patch: Partial<Task>) => {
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

      const dbPatch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.title !== undefined) dbPatch.title = patch.title;
      if (patch.description !== undefined) dbPatch.description = patch.description;
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.priority !== undefined) dbPatch.priority = patch.priority;
      if (patch.projectId !== undefined) dbPatch.project_id = patch.projectId;
      if (patch.assigneeId !== undefined) dbPatch.assignee_id = patch.assigneeId;
      if (patch.startDate !== undefined) dbPatch.start_date = patch.startDate || null;
      if (patch.dueDate !== undefined) dbPatch.due_date = patch.dueDate || null;
      if (patch.estimatedHours !== undefined) dbPatch.estimated_hours = patch.estimatedHours;
      if (patch.loggedMinutes !== undefined) dbPatch.logged_minutes = patch.loggedMinutes;
      if (patch.recurrence !== undefined) dbPatch.recurrence = patch.recurrence;
      if (patch.pinnedTodayDate !== undefined) dbPatch.pinned_today_date = patch.pinnedTodayDate;
      if (patch.tags !== undefined) dbPatch.tags = patch.tags;
      if (patch.subtasks !== undefined) dbPatch.subtasks = patch.subtasks;
      if (patch.comments !== undefined) dbPatch.comments = patch.comments;
      if (patch.order !== undefined) dbPatch.position = patch.order;

      const { error } = await supabase.from('tasks').update(dbPatch).eq('id', id);
      if (error) {
        notify(`Lỗi cập nhật: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      await logActivity('đã cập nhật', patch.title ?? target.title, currentUser?.id ?? '');
      notify('Đã lưu thay đổi công việc');
      if (patch.status === 'done' && target.status !== 'done') {
        void spawnNextRecurringTask({ ...target, ...patch });
      }
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify, spawnNextRecurringTask]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canDeleteTask(currentUser, target, project)) {
        deny();
        return;
      }

      const { error } = await supabase.from('tasks').delete().eq('id', id);
      if (error) {
        notify(`Không thể xóa: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      await logActivity('đã xóa công việc', target.title, currentUser?.id ?? '');
      notify('Đã xóa công việc', 'info');
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify]
  );

  const setTaskDependencies = useCallback((taskId: string, blockerIds: string[]) => {
    const clean = Array.from(new Set(blockerIds.filter((bid) => bid && bid !== taskId)));
    setTaskDependenciesState((prev) => {
      if (clean.length === 0) {
        const copy = { ...prev };
        delete copy[taskId];
        return copy;
      }
      return { ...prev, [taskId]: clean };
    });
  }, []);

  const getUnresolvedBlockers = useCallback(
    (taskId: string): Task[] => {
      const ids = taskDependencies[taskId] ?? [];
      if (ids.length === 0) return [];
      const map = new Map(data.tasks.map((t) => [t.id, t]));
      return ids
        .map((id) => map.get(id))
        .filter((t): t is Task => Boolean(t && t.status !== 'done'));
    },
    [data.tasks, taskDependencies]
  );

  const moveTaskStatus = useCallback(
    async (id: string, newStatus: TaskStatus) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target || target.status === newStatus) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canMoveTask(currentUser, target, project)) {
        deny();
        return;
      }

      if (newStatus === 'in_progress' || newStatus === 'done') {
        const unresolved = getUnresolvedBlockers(id);
        if (unresolved.length > 0) {
          notify(
            `Lưu ý: "${target.title}" vẫn còn ${unresolved.length} việc tiền đề chưa xong.`,
            'info'
          );
        }
      }

      const nowIso = new Date().toISOString();
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, status: newStatus, updatedAt: nowIso } : t
        ),
      }));

      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus, updated_at: nowIso })
        .eq('id', id);

      if (error) {
        await fetchAllData();
        notify(`Không thể chuyển trạng thái: ${error.message}`, 'error');
        return;
      }

      await logActivity(
        `đã chuyển sang ${STATUS_META[newStatus].label}`,
        target.title,
        currentUser?.id ?? ''
      );
      notify(`Đã chuyển sang "${STATUS_META[newStatus].label}"`);
      if (newStatus === 'done') {
        void spawnNextRecurringTask(target);
      }
    },
    [
      currentUser,
      data.projects,
      data.tasks,
      deny,
      fetchAllData,
      logActivity,
      notify,
      getUnresolvedBlockers,
      spawnNextRecurringTask,
    ]
  );

  const reorderTaskInColumn = useCallback(
    async (activeId: string, overId: string) => {
      if (activeId === overId) return;
      const activeTask = data.tasks.find((t) => t.id === activeId);
      const overTask = data.tasks.find((t) => t.id === overId);
      if (!activeTask || !overTask || activeTask.status !== overTask.status) return;
      const project = data.projects.find((p) => p.id === activeTask.projectId) ?? null;
      if (!canMoveTask(currentUser, activeTask, project)) {
        deny();
        return;
      }

      const colTasks = data.tasks
        .filter((t) => t.status === activeTask.status)
        .sort((a, b) => a.order - b.order);
      const oldIdx = colTasks.findIndex((t) => t.id === activeId);
      const newIdx = colTasks.findIndex((t) => t.id === overId);
      if (oldIdx === -1 || newIdx === -1) return;

      const reordered = [...colTasks];
      const [moved] = reordered.splice(oldIdx, 1);
      reordered.splice(newIdx, 0, moved);
      const orderMap = new Map<string, number>();
      reordered.forEach((t, idx) => orderMap.set(t.id, idx));

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t
        ),
      }));

      await Promise.all(
        reordered.map((t, idx) =>
          supabase.from('tasks').update({ position: idx }).eq('id', t.id)
        )
      );
    },
    [currentUser, data.projects, data.tasks, deny]
  );

  const duplicateTask = useCallback(
    async (taskId: string): Promise<Task | null> => {
      const source = data.tasks.find((t) => t.id === taskId);
      if (!source) return null;
      const project = data.projects.find((p) => p.id === source.projectId) ?? null;
      if (!canCreateTaskInProject(currentUser, project)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? '';
      const clonedSubtasks = source.subtasks.map((s) => ({
        ...s,
        id: generateId('sub'),
        completed: false,
      }));

      const { data: inserted, error } = await supabase
        .from('tasks')
        .insert({
          title: `${source.title} (Bản sao)`,
          description: source.description,
          status: source.status,
          priority: source.priority,
          project_id: source.projectId,
          assignee_id: canAssignTaskInProject(currentUser, project)
            ? source.assigneeId
            : actorId,
          created_by_id: actorId,
          start_date: source.startDate ?? null,
          due_date: source.dueDate ?? null,
          estimated_hours: source.estimatedHours,
          logged_minutes: 0,
          tags: source.tags,
          subtasks: clonedSubtasks,
          comments: [],
          position: data.tasks.filter((t) => t.status === source.status).length,
        })
        .select()
        .single();

      if (error || !inserted) {
        notify(`Không thể nhân bản: ${error?.message ?? 'Lỗi'}`, 'error');
        return null;
      }

      const cloned = mapTaskRow(inserted as TaskRow);
      setData((prev) => ({ ...prev, tasks: [cloned, ...prev.tasks] }));
      await logActivity('đã nhân bản công việc', cloned.title, actorId);
      notify(`Đã nhân bản "${source.title}"`);
      return cloned;
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify]
  );

  const bulkUpdateTasks = useCallback(
    async (taskIds: string[], patch: Partial<Task>) => {
      const idSet = new Set(taskIds);
      const editableIds = data.tasks
        .filter((t) => {
          if (!idSet.has(t.id)) return false;
          const proj = data.projects.find((p) => p.id === t.projectId) ?? null;
          if (!canEditTask(currentUser, t, proj)) return false;
          if (patch.assigneeId !== undefined && !canAssignTaskInProject(currentUser, proj)) {
            return false;
          }
          return true;
        })
        .map((t) => t.id);

      if (editableIds.length === 0) {
        deny();
        return;
      }

      const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.priority !== undefined) dbPatch.priority = patch.priority;
      if (patch.assigneeId !== undefined) dbPatch.assignee_id = patch.assigneeId;
      if (patch.dueDate !== undefined) dbPatch.due_date = patch.dueDate || null;
      if (patch.pinnedTodayDate !== undefined) dbPatch.pinned_today_date = patch.pinnedTodayDate;

      const { error } = await supabase
        .from('tasks')
        .update(dbPatch)
        .in('id', editableIds);

      if (error) {
        notify(`Lỗi cập nhật hàng loạt: ${error.message}`, 'error');
        return;
      }

      const editSet = new Set(editableIds);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (editSet.has(t.id) ? { ...t, ...patch } : t)),
      }));
      await logActivity(
        `đã cập nhật hàng loạt ${editableIds.length} công việc`,
        Object.keys(patch).join(', '),
        currentUser?.id ?? ''
      );
      notify(`Đã cập nhật ${editableIds.length} công việc`);
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify]
  );

  const bulkDeleteTasks = useCallback(
    async (taskIds: string[]) => {
      const idSet = new Set(taskIds);
      const deletableIds = data.tasks
        .filter((t) => {
          if (!idSet.has(t.id)) return false;
          const proj = data.projects.find((p) => p.id === t.projectId) ?? null;
          return canDeleteTask(currentUser, t, proj);
        })
        .map((t) => t.id);

      if (deletableIds.length === 0) {
        deny();
        return;
      }

      const { error } = await supabase.from('tasks').delete().in('id', deletableIds);
      if (error) {
        notify(`Lỗi xóa hàng loạt: ${error.message}`, 'error');
        return;
      }

      const delSet = new Set(deletableIds);
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => !delSet.has(t.id)),
      }));
      await logActivity(
        'đã xóa hàng loạt',
        `${deletableIds.length} công việc`,
        currentUser?.id ?? ''
      );
      notify(`Đã xóa ${deletableIds.length} công việc`, 'info');
    },
    [currentUser, data.projects, data.tasks, deny, logActivity, notify]
  );

  const stopTimer = useCallback(async () => {
    if (!activeTimer) return;
    const elapsedSec = Math.floor((Date.now() - activeTimer.startedAt) / 1000);
    const addedMinutes = elapsedSec >= 15 ? Math.max(1, Math.round(elapsedSec / 60)) : 0;
    const target = data.tasks.find((t) => t.id === activeTimer.taskId);
    const project = target
      ? data.projects.find((p) => p.id === target.projectId) ?? null
      : null;
    setActiveTimer(null);

    if (target && addedMinutes > 0 && canEditTask(currentUser, target, project)) {
      const nextMinutes = (target.loggedMinutes ?? 0) + addedMinutes;
      await supabase
        .from('tasks')
        .update({ logged_minutes: nextMinutes, updated_at: new Date().toISOString() })
        .eq('id', target.id);

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === target.id ? { ...t, loggedMinutes: nextMinutes } : t
        ),
      }));
      await logActivity(
        `đã ghi nhận ${addedMinutes} phút làm việc cho`,
        target.title,
        currentUser?.id ?? ''
      );
      notify(`Đã lưu ${addedMinutes} phút vào "${target.title}"`);
    } else {
      notify('Đã dừng bấm giờ', 'info');
    }
  }, [activeTimer, currentUser, data.projects, data.tasks, logActivity, notify]);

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
        void stopTimer();
      }
      setActiveTimer({ taskId, startedAt: Date.now() });
      notify(`Đang bấm giờ: "${target.title}"`, 'info');
    },
    [activeTimer, currentUser, data.projects, data.tasks, deny, notify, stopTimer]
  );

  const logTaskMinutes = useCallback(
    async (
      taskId: string,
      minutes: number,
      activityPrefix?: string
    ): Promise<boolean> => {
      const rounded = Math.round(minutes);
      if (rounded <= 0) return false;
      const target = data.tasks.find((t) => t.id === taskId);
      const project = target
        ? data.projects.find((p) => p.id === target.projectId) ?? null
        : null;
      if (!target || !canEditTask(currentUser, target, project)) {
        return false;
      }

      const nextMinutes = (target.loggedMinutes ?? 0) + rounded;
      const { error } = await supabase
        .from('tasks')
        .update({ logged_minutes: nextMinutes, updated_at: new Date().toISOString() })
        .eq('id', target.id);

      if (error) {
        notify(`Không thể lưu thời gian Pomodoro: ${error.message}`, 'error');
        return false;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === target.id ? { ...t, loggedMinutes: nextMinutes } : t
        ),
      }));
      await logActivity(
        activityPrefix ?? `đã hoàn thành phiên Pomodoro ${rounded} phút cho`,
        target.title,
        currentUser?.id ?? ''
      );
      notify(`Đã lưu ${rounded} phút Pomodoro vào "${target.title}"`);
      return true;
    },
    [currentUser, data.projects, data.tasks, logActivity, notify]
  );

  const togglePinToday = useCallback(
    async (taskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canEditTask(currentUser, target, project)) {
        deny();
        return;
      }

      const todayISO = toISODate(new Date());
      if (target.pinnedTodayDate === todayISO) {
        const { error } = await supabase
          .from('tasks')
          .update({ pinned_today_date: null, updated_at: new Date().toISOString() })
          .eq('id', taskId);
        if (error) {
          notify(`Không thể bỏ ghim: ${error.message}`, 'error');
          return;
        }
        setData((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === taskId ? { ...t, pinnedTodayDate: null } : t
          ),
        }));
        notify('Đã bỏ ghim khỏi 3 việc trọng tâm', 'info');
        return;
      }

      const ownerKey = target.assigneeId ?? currentUser?.id ?? null;
      const pinnedCount = data.tasks.filter(
        (t) =>
          t.status !== 'done' &&
          t.pinnedTodayDate === todayISO &&
          (t.assigneeId ?? t.createdById ?? null) === ownerKey
      ).length;

      if (pinnedCount >= 3) {
        notify('Mỗi người chỉ nên ghim tối đa 3 việc trọng tâm trong ngày!', 'info');
        return;
      }

      const { error } = await supabase
        .from('tasks')
        .update({ pinned_today_date: todayISO, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      if (error) {
        notify(`Không thể ghim việc trọng tâm: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, pinnedTodayDate: todayISO } : t
        ),
      }));
      notify(`Đã ghim "${target.title}" vào 3 việc trọng tâm hôm nay`);
    },
    [currentUser, data.projects, data.tasks, deny, notify]
  );

  const markNotificationsRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setReadNotificationIds((prev) => Array.from(new Set([...prev, ...ids])).slice(-100));
  }, []);

  const updateOwnProfile = useCallback(
    async (patch: {
      name: string;
      role: string;
      color: string;
      newPassword?: string;
    }): Promise<AuthResult> => {
      if (!currentUser) return { ok: false, error: 'Chưa đăng nhập.' };
      const cleanName = patch.name.trim();
      if (!cleanName) return { ok: false, error: 'Họ và tên không được để trống.' };

      if (patch.newPassword && patch.newPassword.length > 0) {
        if (patch.newPassword.length < 6) {
          return { ok: false, error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' };
        }
        const { error: pwdErr } = await supabase.auth.updateUser({
          password: patch.newPassword,
        });
        if (pwdErr) {
          return { ok: false, error: pwdErr.message };
        }
      }

      const nextInitials = getInitials(cleanName);
      const nextRole = patch.role.trim() || currentUser.role;
      const { error } = await supabase
        .from('profiles')
        .update({
          name: cleanName,
          role: nextRole,
          color: patch.color,
          initials: nextInitials,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentUser.id);

      if (error) {
        return { ok: false, error: error.message };
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === currentUser.id
            ? { ...m, name: cleanName, role: nextRole, color: patch.color, initials: nextInitials }
            : m
        ),
      }));
      notify('Đã cập nhật hồ sơ cá nhân');
      return { ok: true };
    },
    [currentUser, notify]
  );

  const toggleSubtask = useCallback(
    async (taskId: string, subtaskId: string) => {
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;
      const project = data.projects.find((p) => p.id === target.projectId) ?? null;
      if (!canEditTask(currentUser, target, project)) {
        deny();
        return;
      }

      const nextSubtasks = target.subtasks.map((s) =>
        s.id === subtaskId ? { ...s, completed: !s.completed } : s
      );
      await supabase
        .from('tasks')
        .update({ subtasks: nextSubtasks, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, subtasks: nextSubtasks } : t
        ),
      }));
    },
    [currentUser, data.projects, data.tasks, deny]
  );

  const addComment = useCallback(
    async (taskId: string, content: string) => {
      if (!canComment(currentUser)) {
        deny();
        return;
      }
      const trimmed = content.trim();
      if (!trimmed) return;
      const target = data.tasks.find((t) => t.id === taskId);
      if (!target) return;

      const actorId = currentUser?.id ?? '';
      const newComment = {
        id: generateId('cmt'),
        authorId: actorId,
        content: trimmed,
        createdAt: new Date().toISOString(),
      };
      const nextComments = [...target.comments, newComment];

      const { error } = await supabase
        .from('tasks')
        .update({ comments: nextComments, updated_at: new Date().toISOString() })
        .eq('id', taskId);

      if (error) {
        notify(`Không thể gửi bình luận: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === taskId ? { ...t, comments: nextComments } : t
        ),
      }));
      await logActivity('đã bình luận vào', target.title, actorId);
      notify('Đã thêm bình luận');
    },
    [currentUser, data.tasks, deny, logActivity, notify]
  );

  const addProject = useCallback(
    async (input: ProjectInput): Promise<Project | null> => {
      if (!canCreateProject(currentUser)) {
        deny();
        return null;
      }
      const actorId = currentUser?.id ?? '';
      const ownerId =
        input.ownerId && canTransferProjectOwner(currentUser) ? input.ownerId : actorId;
      const memberIds = Array.from(new Set([ownerId, ...(input.memberIds ?? [])]));

      const { data: inserted, error } = await supabase
        .from('projects')
        .insert({
          name: input.name,
          description: input.description,
          color: input.color,
          owner_id: ownerId,
        })
        .select()
        .single();

      if (error || !inserted) {
        notify(`Không thể tạo dự án: ${error?.message ?? 'Lỗi'}`, 'error');
        return null;
      }

      await supabase.from('project_members').insert(
        memberIds.map((mid) => ({
          project_id: inserted.id,
          member_id: mid,
        }))
      );

      const newProject = mapProjectRow(inserted as ProjectRow, memberIds);
      setData((prev) => ({ ...prev, projects: [...prev.projects, newProject] }));
      await logActivity('đã tạo dự án mới', newProject.name, actorId);
      notify(`Đã tạo dự án "${newProject.name}"`);
      return newProject;
    },
    [currentUser, deny, logActivity, notify]
  );

  const updateProject = useCallback(
    async (id: string, patch: Partial<ProjectInput>) => {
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

      const { error } = await supabase
        .from('projects')
        .update({
          name: patch.name ?? target.name,
          description: patch.description ?? target.description,
          color: patch.color ?? target.color,
          owner_id: nextOwnerId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) {
        notify(`Không thể cập nhật dự án: ${error.message}`, 'error');
        return;
      }

      // Sync project_members diff
      const added = nextMemberIds.filter((mid) => !target.memberIds.includes(mid));
      const removed = target.memberIds.filter((mid) => !nextMemberIds.includes(mid));
      if (added.length > 0) {
        await supabase.from('project_members').insert(
          added.map((mid) => ({ project_id: id, member_id: mid }))
        );
      }
      if (removed.length > 0) {
        await supabase
          .from('project_members')
          .delete()
          .eq('project_id', id)
          .in('member_id', removed);
      }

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
    async (id: string) => {
      const target = data.projects.find((p) => p.id === id);
      if (!target) return;
      if (!canDeleteProject(currentUser, target)) {
        deny();
        return;
      }

      const { error } = await supabase.from('projects').delete().eq('id', id);
      if (error) {
        notify(`Không thể xóa dự án: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
        tasks: prev.tasks.filter((t) => t.projectId !== id),
      }));
      setSelectedProjectId((curr) => (curr === id ? null : curr));
      await logActivity('đã xóa dự án', target.name, currentUser?.id ?? '');
      notify('Đã xóa dự án', 'info');
    },
    [currentUser, data.projects, deny, logActivity, notify]
  );

  const updateMember = useCallback(
    async (id: string, patch: Partial<MemberInput>) => {
      const target = data.members.find((m) => m.id === id);
      if (!target) return;
      if (!canEditMember(currentUser, target)) {
        deny();
        return;
      }
      const allowedRoles = getAssignableRoles(currentUser);
      const nextName = patch.name !== undefined ? patch.name.trim() : target.name;
      const nextRole =
        patch.role !== undefined ? patch.role.trim() || 'Thành viên' : target.role;
      const nextAccessRole =
        target.accessRole === 'admin'
          ? 'admin'
          : patch.accessRole &&
              patch.accessRole !== 'admin' &&
              allowedRoles.includes(patch.accessRole)
            ? patch.accessRole
            : target.accessRole;
      const nextColor = patch.color ?? target.color;
      const nextInitials = getInitials(nextName);
      const nextCanUseAI =
        target.accessRole === 'admin'
          ? true
          : isAdmin(currentUser) && patch.canUseAI !== undefined
            ? patch.canUseAI
            : Boolean(target.canUseAI);

      const dbUpdate: Record<string, unknown> = {
        name: nextName,
        role: nextRole,
        access_role: nextAccessRole,
        color: nextColor,
        initials: nextInitials,
        updated_at: new Date().toISOString(),
      };
      if (isAdmin(currentUser)) {
        dbUpdate.can_use_ai = nextCanUseAI;
      }

      const { error } = await supabase
        .from('profiles')
        .update(dbUpdate)
        .eq('id', id);

      if (error) {
        notify(`Không thể cập nhật thành viên: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === id
            ? {
                ...m,
                name: nextName,
                role: nextRole,
                accessRole: nextAccessRole,
                color: nextColor,
                initials: nextInitials,
                canUseAI: nextCanUseAI,
              }
            : m
        ),
      }));
      notify('Đã cập nhật thông tin thành viên');
    },
    [currentUser, data.members, deny, notify]
  );

  const toggleMemberAIAccess = useCallback(
    async (memberId: string) => {
      if (!canManageAIAccess(currentUser)) {
        deny();
        return;
      }
      const target = data.members.find((m) => m.id === memberId);
      if (!target || target.accessRole === 'admin') return;

      const nextCanUseAI = !Boolean(target.canUseAI);
      const { error } = await supabase
        .from('profiles')
        .update({
          can_use_ai: nextCanUseAI,
          updated_at: new Date().toISOString(),
        })
        .eq('id', memberId);

      if (error) {
        notify(`Không thể cập nhật quyền AI: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.map((m) =>
          m.id === memberId ? { ...m, canUseAI: nextCanUseAI } : m
        ),
      }));
      await logActivity(
        nextCanUseAI
          ? 'đã cấp quyền Trợ lý AI cho'
          : 'đã thu hồi quyền Trợ lý AI của',
        target.name,
        currentUser?.id ?? ''
      );
      notify(
        nextCanUseAI
          ? `Đã cấp quyền Trợ lý AI cho ${target.name}`
          : `Đã thu hồi quyền Trợ lý AI của ${target.name}`,
        'info'
      );
    },
    [currentUser, data.members, deny, logActivity, notify]
  );

  const deleteMember = useCallback(
    async (id: string) => {
      const target = data.members.find((m) => m.id === id);
      if (!target) return;
      if (!canDeleteMember(currentUser, target)) {
        deny();
        return;
      }

      const { error } = await supabase.from('profiles').delete().eq('id', id);
      if (error) {
        notify(`Không thể xóa thành viên: ${error.message}`, 'error');
        return;
      }

      setData((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
        tasks: prev.tasks.map((t) =>
          t.assigneeId === id ? { ...t, assigneeId: null } : t
        ),
        projects: prev.projects.map((p) => ({
          ...p,
          memberIds: p.memberIds.filter((mid) => mid !== id),
        })),
      }));
      setFilters((prev) =>
        prev.assigneeId === id ? { ...prev, assigneeId: 'all' } : prev
      );
      await logActivity('đã xóa thành viên', target.name, currentUser?.id ?? '');
      notify('Đã xóa thành viên', 'info');
    },
    [currentUser, data.members, deny, logActivity, notify]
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
    async (jsonString: string): Promise<boolean> => {
      if (!canImportOrResetData(currentUser)) {
        deny();
        return false;
      }
      try {
        const parsed = JSON.parse(jsonString) as Partial<AppData>;
        if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.tasks)) {
          notify('File JSON không đúng định dạng QLCV Pro', 'error');
          return false;
        }
        const actorId = currentUser?.id ?? '';
        for (const p of parsed.projects) {
          const { data: insProj } = await supabase
            .from('projects')
            .insert({
              name: p.name,
              description: p.description ?? '',
              color: p.color ?? '#6366f1',
              owner_id: actorId,
            })
            .select()
            .single();
          if (insProj) {
            await supabase
              .from('project_members')
              .insert({ project_id: insProj.id, member_id: actorId });
            const projTasks = parsed.tasks.filter((t) => t.projectId === p.id);
            if (projTasks.length > 0) {
              await supabase.from('tasks').insert(
                projTasks.map((t, idx) => ({
                  title: t.title,
                  description: t.description ?? '',
                  status: t.status ?? 'todo',
                  priority: t.priority ?? 'medium',
                  project_id: insProj.id,
                  assignee_id: actorId,
                  created_by_id: actorId,
                  start_date: t.startDate ?? null,
                  due_date: t.dueDate ?? null,
                  estimated_hours: t.estimatedHours ?? null,
                  logged_minutes: t.loggedMinutes ?? 0,
                  tags: t.tags ?? [],
                  subtasks: t.subtasks ?? [],
                  comments: t.comments ?? [],
                  position: idx,
                }))
              );
            }
          }
        }
        await fetchAllData();
        notify('Đã nhập dữ liệu vào Supabase thành công');
        return true;
      } catch {
        notify('Không thể đọc file JSON', 'error');
        return false;
      }
    },
    [currentUser, deny, fetchAllData, notify]
  );

  const resetToSeedData = useCallback(async () => {
    if (!canImportOrResetData(currentUser) || !currentUser) {
      deny();
      return;
    }
    await seedStarterWorkspace(currentUser.id);
    await fetchAllData(currentUser.id);
    notify('Đã tạo thêm dữ liệu mẫu trong cơ sở dữ liệu', 'info');
  }, [currentUser, deny, fetchAllData, notify, seedStarterWorkspace]);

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
    authLoading,
    syncing,
    login,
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
    logTaskMinutes,
    togglePinToday,
    readNotificationIds,
    markNotificationsRead,
    taskDependencies,
    setTaskDependencies,
    getUnresolvedBlockers,
    updateOwnProfile,
    toggleSubtask,
    addComment,
    addProject,
    updateProject,
    deleteProject,
    updateMember,
    toggleMemberAIAccess,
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
