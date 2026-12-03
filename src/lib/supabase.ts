import { createClient } from '@supabase/supabase-js';
import type {
  AccessRole,
  ActivityLog,
  Member,
  Project,
  Subtask,
  Task,
  TaskComment,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../types/task';
import { getInitials } from '../utils/helpers';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://xjvnoheamuvqiubhazib.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_lOmIBg_P0etx9HGFTXcmaw_GLbN0jEO';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export interface ProfileRow {
  id: string;
  email: string;
  name: string;
  role: string;
  access_role: AccessRole;
  initials: string;
  color: string;
  can_use_ai?: boolean | null;
  created_at: string;
}

export interface ProjectRow {
  id: string;
  name: string;
  description: string;
  color: string;
  owner_id: string;
  created_at: string;
}

export interface ProjectMemberRow {
  project_id: string;
  member_id: string;
}

export interface TaskRow {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  project_id: string;
  assignee_id: string | null;
  created_by_id: string | null;
  start_date: string | null;
  due_date: string | null;
  estimated_hours: number | null;
  logged_minutes: number;
  recurrence?: TaskRecurrence | null;
  pinned_today_date?: string | null;
  tags: string[] | null;
  subtasks: Subtask[] | null;
  comments: TaskComment[] | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityRow {
  id: string;
  actor_id: string | null;
  action: string;
  target_title: string;
  created_at: string;
}

export function mapProfileRow(row: ProfileRow): Member {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    accessRole: row.access_role,
    email: row.email,
    initials: row.initials || getInitials(row.name),
    color: row.color,
    canUseAI: Boolean(row.can_use_ai || row.access_role === 'admin'),
  };
}

export function mapProjectRow(row: ProjectRow, memberIds: string[]): Project {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    color: row.color,
    ownerId: row.owner_id,
    memberIds: Array.from(new Set([row.owner_id, ...memberIds])),
    createdAt: row.created_at,
  };
}

export function mapTaskRow(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    status: row.status,
    priority: row.priority,
    projectId: row.project_id,
    assigneeId: row.assignee_id,
    createdById: row.created_by_id,
    startDate: row.start_date,
    dueDate: row.due_date,
    estimatedHours: row.estimated_hours !== null ? Number(row.estimated_hours) : null,
    loggedMinutes: row.logged_minutes ?? 0,
    recurrence: row.recurrence ?? 'none',
    pinnedTodayDate: row.pinned_today_date ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    subtasks: Array.isArray(row.subtasks) ? row.subtasks : [],
    comments: Array.isArray(row.comments) ? row.comments : [],
    order: row.position ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapActivityRow(row: ActivityRow): ActivityLog {
  return {
    id: row.id,
    actorId: row.actor_id ?? '',
    action: row.action,
    targetTitle: row.target_title,
    timestamp: row.created_at,
  };
}
