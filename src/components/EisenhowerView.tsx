import { useMemo } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Star,
  Timer,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePomodoro } from '../context/PomodoroContext';
import type { Task, TaskPriority } from '../types/task';
import {
  formatDateVN,
  isDueSoon,
  isOverdue,
  PRIORITY_META,
  toISODate,
} from '../utils/helpers';
import {
  canCreateTask,
  canCreateTaskInProject,
  canEditTask,
  canMoveTask,
} from '../utils/permissions';

interface EisenhowerViewProps {
  onSelectTask: (task: Task) => void;
  onCreateTaskInPriority: (priority: TaskPriority, dueDate: string | null) => void;
}

type QuadrantKey = 'q1' | 'q2' | 'q3' | 'q4';

const QUADRANT_CONFIG: Record<
  QuadrantKey,
  {
    title: string;
    subtitle: string;
    badge: string;
    borderClass: string;
    headerBg: string;
    titleClass: string;
    icon: typeof Flame;
    defaultPriority: TaskPriority;
    defaultDueToday: boolean;
  }
> = {
  q1: {
    title: 'Làm ngay',
    subtitle: 'Quan trọng & Khẩn cấp (Ưu tiên cao/khẩn • Quá hạn hoặc ≤ 3 ngày)',
    badge: 'Q1 • Ưu tiên #1',
    borderClass: 'border-rose-200 dark:border-rose-900/60',
    headerBg: 'bg-rose-50/80 dark:bg-rose-950/30',
    titleClass: 'text-rose-700 dark:text-rose-300',
    icon: Flame,
    defaultPriority: 'urgent',
    defaultDueToday: true,
  },
  q2: {
    title: 'Lên lịch làm',
    subtitle: 'Quan trọng nhưng chưa gấp (Ưu tiên cao/khẩn • Hạn xa hoặc chưa đặt)',
    badge: 'Q2 • Chiến lược',
    borderClass: 'border-indigo-200 dark:border-indigo-900/60',
    headerBg: 'bg-indigo-50/80 dark:bg-indigo-950/30',
    titleClass: 'text-indigo-700 dark:text-indigo-300',
    icon: Calendar,
    defaultPriority: 'high',
    defaultDueToday: false,
  },
  q3: {
    title: 'Giao việc / Xử lý nhanh',
    subtitle: 'Gấp nhưng ưu tiên vừa/thấp (Hạn ≤ 3 ngày • Nên giao hoặc làm nhanh)',
    badge: 'Q3 • Ủy quyền',
    borderClass: 'border-amber-200 dark:border-amber-900/60',
    headerBg: 'bg-amber-50/80 dark:bg-amber-950/30',
    titleClass: 'text-amber-700 dark:text-amber-300',
    icon: Users,
    defaultPriority: 'medium',
    defaultDueToday: true,
  },
  q4: {
    title: 'Để sau / Cân nhắc',
    subtitle: 'Chưa gấp & ưu tiên thấp/vừa (Làm khi rảnh hoặc loại bỏ bớt)',
    badge: 'Q4 • Giảm tải',
    borderClass: 'border-slate-200 dark:border-slate-800',
    headerBg: 'bg-slate-50 dark:bg-slate-800/60',
    titleClass: 'text-slate-700 dark:text-slate-300',
    icon: Clock,
    defaultPriority: 'low',
    defaultDueToday: false,
  },
};

export function EisenhowerView({
  onSelectTask,
  onCreateTaskInPriority,
}: EisenhowerViewProps) {
  const {
    filteredTasks,
    projects,
    members,
    currentUser,
    selectedProjectId,
    moveTaskStatus,
    togglePinToday,
  } = useApp();
  const { openModal: openPomodoro } = usePomodoro();

  const todayISO = toISODate(new Date());
  const selectedProj = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;
  const allowCreate = selectedProj
    ? canCreateTaskInProject(currentUser, selectedProj)
    : canCreateTask(currentUser);

  const quadrants = useMemo(() => {
    const open = filteredTasks.filter((t) => t.status !== 'done');
    const grouped: Record<QuadrantKey, Task[]> = { q1: [], q2: [], q3: [], q4: [] };

    open.forEach((t) => {
      const isImportant = t.priority === 'urgent' || t.priority === 'high';
      const isUrgent =
        isOverdue(t.dueDate, t.status) || isDueSoon(t.dueDate, t.status);

      if (isImportant && isUrgent) grouped.q1.push(t);
      else if (isImportant && !isUrgent) grouped.q2.push(t);
      else if (!isImportant && isUrgent) grouped.q3.push(t);
      else grouped.q4.push(t);
    });

    (Object.keys(grouped) as QuadrantKey[]).forEach((k) => {
      grouped[k].sort((a, b) => {
        const wDiff =
          PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        if (wDiff !== 0) return wDiff;
        return (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99');
      });
    });

    return grouped;
  }, [filteredTasks]);

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {(['q1', 'q2', 'q3', 'q4'] as QuadrantKey[]).map((key) => {
          const cfg = QUADRANT_CONFIG[key];
          const Icon = cfg.icon;
          const list = quadrants[key];

          return (
            <section
              key={key}
              className={`flex min-h-[290px] flex-col overflow-hidden rounded-2xl border bg-white shadow-2xs dark:bg-slate-900 ${cfg.borderClass}`}
            >
              {/* Quadrant Header */}
              <div
                className={`flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 ${cfg.headerBg}`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Icon className={`h-4 w-4 shrink-0 ${cfg.titleClass}`} />
                    <h2 className={`text-sm font-bold ${cfg.titleClass}`}>
                      {cfg.title}
                    </h2>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 shadow-2xs dark:bg-slate-900 dark:text-slate-200">
                      {list.length}
                    </span>
                    <span className="hidden rounded-md bg-white/70 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:inline dark:bg-slate-900/60 dark:text-slate-400">
                      {cfg.badge}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {cfg.subtitle}
                  </p>
                </div>

                {allowCreate && (
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTaskInPriority(
                        cfg.defaultPriority,
                        cfg.defaultDueToday ? todayISO : null
                      )
                    }
                    className="shrink-0 rounded-lg bg-white p-1.5 text-slate-500 shadow-2xs hover:text-indigo-600 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-indigo-400"
                    title={`Thêm việc vào ô ${cfg.title}`}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Tasks list */}
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {list.length === 0 ? (
                  <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-800">
                    Không có công việc nào trong nhóm này
                  </div>
                ) : (
                  list.map((task) => {
                    const proj =
                      projects.find((p) => p.id === task.projectId) ?? null;
                    const assignee = members.find((m) => m.id === task.assigneeId);
                    const allowMove = canMoveTask(currentUser, task, proj);
                    const allowEdit = canEditTask(currentUser, task, proj);
                    const overdue = isOverdue(task.dueDate, task.status);
                    const isMit = task.pinnedTodayDate === todayISO;

                    return (
                      <div
                        key={task.id}
                        className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 transition-colors hover:border-indigo-300 hover:bg-white dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-indigo-700 dark:hover:bg-slate-900"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <button
                            type="button"
                            disabled={!allowMove}
                            onClick={() => void moveTaskStatus(task.id, 'done')}
                            className="shrink-0 text-slate-300 hover:text-emerald-500 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-600"
                            title="Đánh dấu hoàn thành"
                          >
                            {task.status === 'done' ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectTask(task)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="truncate text-xs font-semibold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                              {task.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                              {proj && (
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{ backgroundColor: proj.color }}
                                  />
                                  {proj.name}
                                </span>
                              )}
                              {task.dueDate && (
                                <span
                                  className={
                                    overdue
                                      ? 'font-semibold text-rose-600 dark:text-rose-400'
                                      : ''
                                  }
                                >
                                  • {formatDateVN(task.dueDate)}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_META[task.priority].badgeClass}`}
                          >
                            {PRIORITY_META[task.priority].label}
                          </span>

                          {allowEdit && (
                            <button
                              type="button"
                              onClick={() => void togglePinToday(task.id)}
                              className={`rounded-md p-1 transition-colors ${
                                isMit
                                  ? 'bg-amber-50 text-amber-500 dark:bg-amber-950/60'
                                  : 'text-slate-400 hover:bg-amber-50 hover:text-amber-500 dark:hover:bg-slate-800'
                              }`}
                              title={
                                isMit
                                  ? 'Bỏ ghim MIT hôm nay'
                                  : 'Ghim vào 3 việc trọng tâm hôm nay'
                              }
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  isMit ? 'fill-amber-400' : ''
                                }`}
                              />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openPomodoro(task.id)}
                            className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                            title="Tập trung Pomodoro cho việc này"
                          >
                            <Timer className="h-3.5 w-3.5" />
                          </button>

                          {assignee && (
                            <span
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: assignee.color }}
                              title={assignee.name}
                            >
                              {assignee.initials}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
