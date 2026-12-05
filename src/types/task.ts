export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';

export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export type ViewMode =
  | 'today'
  | 'dashboard'
  | 'kanban'
  | 'list'
  | 'eisenhower'
  | 'timeline'
  | 'calendar'
  | 'members';

export type AccessRole = 'admin' | 'manager' | 'member' | 'viewer';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TaskComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  projectId: string;
  assigneeId: string | null;
  createdById?: string | null;
  startDate?: string | null; // YYYY-MM-DD
  dueDate: string | null; // YYYY-MM-DD
  estimatedHours: number | null;
  loggedMinutes?: number;
  recurrence?: TaskRecurrence;
  pinnedTodayDate?: string | null; // YYYY-MM-DD when pinned as MIT
  tags: string[];
  subtasks: Subtask[];
  comments: TaskComment[];
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string; // hex color
  ownerId: string;
  memberIds: string[];
  createdAt: string;
}

export interface Member {
  id: string;
  name: string;
  role: string;
  accessRole: AccessRole;
  email?: string;
  passwordHash?: string;
  initials: string;
  color: string; // tailwind bg class or hex
  canUseAI?: boolean;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  action: string;
  targetTitle: string;
  timestamp: string;
}

export interface FilterState {
  search: string;
  priority: TaskPriority | 'all';
  status: TaskStatus | 'all';
  assigneeId: string | 'all';
  tag: string | 'all';
  onlyOverdue: boolean;
  onlyMine: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'error';
  message: string;
}

export interface ActiveTimer {
  taskId: string;
  startedAt: number;
}

export interface AppData {
  projects: Project[];
  tasks: Task[];
  members: Member[];
  activities: ActivityLog[];
}
