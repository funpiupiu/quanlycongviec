import type {
  AccessRole,
  Member,
  Project,
  Task,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../types/task';

export const STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

export const STATUS_META: Record<
  TaskStatus,
  {
    label: string;
    dotColor: string;
    badgeBg: string;
    badgeText: string;
    barColor: string;
    borderTop: string;
  }
> = {
  todo: {
    label: 'Cần làm',
    dotColor: 'bg-slate-400',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-700 dark:text-slate-300',
    barColor: 'bg-slate-400',
    borderTop: 'border-t-slate-400',
  },
  in_progress: {
    label: 'Đang làm',
    dotColor: 'bg-blue-500',
    badgeBg: 'bg-blue-50 dark:bg-blue-950/60',
    badgeText: 'text-blue-700 dark:text-blue-300',
    barColor: 'bg-blue-500',
    borderTop: 'border-t-blue-500',
  },
  review: {
    label: 'Chờ duyệt',
    dotColor: 'bg-amber-500',
    badgeBg: 'bg-amber-50 dark:bg-amber-950/60',
    badgeText: 'text-amber-700 dark:text-amber-300',
    barColor: 'bg-amber-500',
    borderTop: 'border-t-amber-500',
  },
  done: {
    label: 'Hoàn thành',
    dotColor: 'bg-emerald-500',
    badgeBg: 'bg-emerald-50 dark:bg-emerald-950/60',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    barColor: 'bg-emerald-500',
    borderTop: 'border-t-emerald-500',
  },
};

export const PRIORITY_ORDER: TaskPriority[] = ['urgent', 'high', 'medium', 'low'];

export const RECURRENCE_ORDER: TaskRecurrence[] = ['none', 'daily', 'weekly', 'monthly'];

export const RECURRENCE_META: Record<
  TaskRecurrence,
  { label: string; shortLabel: string }
> = {
  none: { label: 'Không lặp', shortLabel: '' },
  daily: { label: 'Lặp hàng ngày', shortLabel: 'Hàng ngày' },
  weekly: { label: 'Lặp hàng tuần', shortLabel: 'Hàng tuần' },
  monthly: { label: 'Lặp hàng tháng', shortLabel: 'Hàng tháng' },
};

export const PRIORITY_META: Record<
  TaskPriority,
  {
    label: string;
    weight: number;
    badgeClass: string;
    dotClass: string;
    barColor: string;
  }
> = {
  urgent: {
    label: 'Khẩn cấp',
    weight: 4,
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
    dotClass: 'bg-rose-500',
    barColor: 'bg-rose-500',
  },
  high: {
    label: 'Cao',
    weight: 3,
    badgeClass:
      'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800/60',
    dotClass: 'bg-orange-500',
    barColor: 'bg-orange-500',
  },
  medium: {
    label: 'Trung bình',
    weight: 2,
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/60',
    dotClass: 'bg-sky-500',
    barColor: 'bg-sky-500',
  },
  low: {
    label: 'Thấp',
    weight: 1,
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
    barColor: 'bg-slate-400',
  },
};

export const PROJECT_COLORS = [
  '#6366f1', // Indigo
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#8b5cf6', // Violet
  '#ef4444', // Red
  '#3b82f6', // Blue
];

export const SUGGESTED_TAGS = [
  'Frontend',
  'Backend',
  'UI/UX',
  'Nội dung',
  'Khẩn cấp',
  'Họp',
  'Tối ưu',
  'Tài liệu',
];

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36);
  return `${prefix}_${time}_${rand}`;
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(base: Date, days: number): Date {
  const copy = new Date(base);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function addOneMonthClamped(base: Date): Date {
  const day = base.getDate();
  const next = new Date(base.getFullYear(), base.getMonth() + 1, 1);
  const lastDay = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

export function advanceRecurrenceDate(
  isoDate: string | null | undefined,
  recurrence: TaskRecurrence
): string {
  const todayStr = toISODate(new Date());
  const parts = isoDate ? isoDate.split('-').map(Number) : [];
  let cursor =
    parts.length === 3 && !parts.some(Number.isNaN)
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();

  const step = (d: Date): Date => {
    if (recurrence === 'daily') return addDays(d, 1);
    if (recurrence === 'weekly') return addDays(d, 7);
    if (recurrence === 'monthly') return addOneMonthClamped(d);
    return d;
  };

  if (recurrence === 'none') return toISODate(cursor);

  cursor = step(cursor);
  let guard = 0;
  while (toISODate(cursor) <= todayStr && guard < 400) {
    cursor = step(cursor);
    guard += 1;
  }
  return toISODate(cursor);
}

export function formatDateVN(isoDate: string | null): string {
  if (!isoDate) return 'Chưa đặt hạn';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const [year, month, day] = parts;
  const todayStr = toISODate(new Date());
  const tomorrowStr = toISODate(addDays(new Date(), 1));
  const yesterdayStr = toISODate(addDays(new Date(), -1));

  if (isoDate === todayStr) return 'Hôm nay';
  if (isoDate === tomorrowStr) return 'Ngày mai';
  if (isoDate === yesterdayStr) return 'Hôm qua';

  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

export function formatRelativeTime(isoTimestamp: string): string {
  const diffMs = Date.now() - new Date(isoTimestamp).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(isoTimestamp).toLocaleDateString('vi-VN');
}

export function isOverdue(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === 'done') return false;
  const todayStr = toISODate(new Date());
  return dueDate < todayStr;
}

export function isDueSoon(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === 'done') return false;
  const todayStr = toISODate(new Date());
  const soonStr = toISODate(addDays(new Date(), 3));
  return dueDate >= todayStr && dueDate <= soonStr;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'TV';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  const lastTwo = words.slice(-2);
  return (lastTwo[0][0] + lastTwo[1][0]).toUpperCase();
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function diffDays(startISO: string, endISO: string): number {
  const s = parseISODate(startISO).getTime();
  const e = parseISODate(endISO).getTime();
  return Math.round((e - s) / 86400000);
}

export const ACCESS_ROLE_ORDER: AccessRole[] = ['admin', 'manager', 'member', 'viewer'];

export const ACCESS_ROLE_META: Record<
  AccessRole,
  {
    label: string;
    shortLabel: string;
    description: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  admin: {
    label: 'Quản trị viên',
    shortLabel: 'Admin',
    description: 'Toàn quyền dự án, công việc, thành viên, phân quyền và dữ liệu.',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
    dotClass: 'bg-rose-500',
  },
  manager: {
    label: 'Quản lý dự án',
    shortLabel: 'Quản lý',
    description:
      'Tạo dự án mới (làm Chủ dự án); trong dự án mình làm chủ có quyền quản lý thành viên, giao việc và sửa việc của mọi người. Trong dự án của người khác chỉ làm việc của mình.',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/60',
    dotClass: 'bg-indigo-500',
  },
  member: {
    label: 'Thành viên',
    shortLabel: 'Thành viên',
    description:
      'Chỉ thực hiện và cập nhật các nhiệm vụ được giao cho mình trong dự án tham gia.',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
    dotClass: 'bg-emerald-500',
  },
  viewer: {
    label: 'Người xem',
    shortLabel: 'Chỉ xem',
    description: 'Chỉ xem dữ liệu, biểu đồ, lịch biểu và báo cáo (không chỉnh sửa).',
    badgeClass:
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
};

export function hashPassword(raw: string): string {
  const input = `qlcv_salt_2026::${raw}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `qlcv_h1_${part1}${part2}`;
}

export function getEffectiveDateRange(task: Task): { start: string; end: string } | null {
  const s = task.startDate ?? null;
  const e = task.dueDate ?? null;
  if (s && e) {
    return s <= e ? { start: s, end: e } : { start: e, end: s };
  }
  if (e) return { start: e, end: e };
  if (s) return { start: s, end: s };
  return null;
}

export function formatDuration(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) return `${mins}p`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}g` : `${h}g ${m}p`;
}

export function formatTimerClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function escapeCSVCell(val: string | number | null | undefined): string {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksToCSV(
  tasks: Task[],
  projects: Project[],
  members: Member[]
): void {
  const headers = [
    'Tiêu đề',
    'Dự án',
    'Trạng thái',
    'Độ ưu tiên',
    'Người thực hiện',
    'Ngày bắt đầu',
    'Hạn chót',
    'Giờ ước tính',
    'Thời gian đã làm',
    'Tiến độ việc con',
    'Nhãn',
  ];

  const rows = tasks.map((t) => {
    const project = projects.find((p) => p.id === t.projectId);
    const assignee = members.find((m) => m.id === t.assigneeId);
    const subDone = t.subtasks.filter((s) => s.completed).length;
    const subStr = t.subtasks.length > 0 ? `${subDone}/${t.subtasks.length}` : '-';
    return [
      t.title,
      project?.name ?? '-',
      STATUS_META[t.status].label,
      PRIORITY_META[t.priority].label,
      assignee?.name ?? 'Chưa giao',
      t.startDate ?? '-',
      t.dueDate ?? '-',
      t.estimatedHours ?? '-',
      formatDuration(t.loggedMinutes ?? 0),
      subStr,
      t.tags.join(', '),
    ]
      .map(escapeCSVCell)
      .join(',');
  });

  const csvContent = `\uFEFF${headers.map(escapeCSVCell).join(',')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qlcv-cong-viec-${toISODate(new Date())}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
