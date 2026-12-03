import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Layers,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../types/task';
import {
  formatDateVN,
  formatRelativeTime,
  isDueSoon,
  isOverdue,
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_META,
  STATUS_ORDER,
} from '../utils/helpers';

interface DashboardViewProps {
  onSelectTask: (task: Task) => void;
}

export function DashboardView({ onSelectTask }: DashboardViewProps) {
  const { tasks, projects, members, activities, selectedProjectId } = useApp();

  const scopedTasks = selectedProjectId
    ? tasks.filter((t) => t.projectId === selectedProjectId)
    : tasks;

  const total = scopedTasks.length;
  const inProgressCount = scopedTasks.filter((t) => t.status === 'in_progress').length;
  const doneCount = scopedTasks.filter((t) => t.status === 'done').length;
  const overdueTasks = scopedTasks.filter((t) => isOverdue(t.dueDate, t.status));
  const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const upcomingAndOverdue = scopedTasks
    .filter((t) => t.status !== 'done' && t.dueDate !== null)
    .filter((t) => isOverdue(t.dueDate, t.status) || isDueSoon(t.dueDate, t.status))
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
    .slice(0, 6);

  // SVG Ring math
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tổng công việc
            </span>
            <div className="rounded-xl bg-indigo-50 p-2 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">{total}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              trên {selectedProjectId ? '1 dự án' : `${projects.length} dự án`}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Đang thực hiện
            </span>
            <div className="rounded-xl bg-blue-50 p-2 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">
              {inProgressCount}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              đang xử lý tích cực
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Hoàn thành
            </span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white">
              {doneCount}
            </span>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {completionRate}%
            </span>
          </div>
        </div>

        <div
          className={`rounded-2xl border p-5 shadow-2xs ${
            overdueTasks.length > 0
              ? 'border-rose-200 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quá hạn
            </span>
            <div className="rounded-xl bg-rose-100 p-2 text-rose-600 dark:bg-rose-950/80 dark:text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span
              className={`text-3xl font-bold ${
                overdueTasks.length > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {overdueTasks.length}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {overdueTasks.length > 0 ? 'cần ưu tiên xử lý' : 'không có việc trễ hạn'}
            </span>
          </div>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Status breakdown + Ring */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
            Tiến độ theo trạng thái
          </h2>
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            {/* Circular Ring */}
            <div className="relative flex shrink-0 items-center justify-center">
              <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="text-indigo-600 transition-all duration-500 dark:text-indigo-500"
                />
              </svg>
              <div className="absolute text-center">
                <div className="text-xl font-bold text-slate-900 dark:text-white">
                  {completionRate}%
                </div>
                <div className="text-[10px] font-medium text-slate-400">Hoàn thành</div>
              </div>
            </div>

            {/* Bars */}
            <div className="w-full flex-1 space-y-3">
              {STATUS_ORDER.map((status) => {
                const count = scopedTasks.filter((t) => t.status === status).length;
                const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                const meta = STATUS_META[status];
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                        <span className={`h-2 w-2 rounded-full ${meta.dotColor}`} />
                        {meta.label}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${meta.barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Priority breakdown */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
            Phân bổ theo độ ưu tiên
          </h2>
          <div className="space-y-3.5">
            {PRIORITY_ORDER.map((priority) => {
              const count = scopedTasks.filter((t) => t.priority === priority).length;
              const pct = total > 0 ? Math.round((count / total) * 100) : 0;
              const meta = PRIORITY_META[priority];
              return (
                <div key={priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                      <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {count} việc
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${meta.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Upcoming/Overdue & Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Upcoming & Overdue */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-amber-500" />
              Sắp đến hạn & Quá hạn
            </h2>
            <span className="text-xs text-slate-400">Nhấn để mở chi tiết</span>
          </div>

          {upcomingAndOverdue.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-400 dark:border-slate-800">
              Tuyệt vời! Không có công việc nào quá hạn hoặc sắp đến hạn.
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingAndOverdue.map((task) => {
                const overdue = isOverdue(task.dueDate, task.status);
                const project = projects.find((p) => p.id === task.projectId);
                const assignee = members.find((m) => m.id === task.assigneeId);

                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/30 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-indigo-800"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {task.title}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        {project && (
                          <span className="flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: project.color }}
                            />
                            {project.name}
                          </span>
                        )}
                        {assignee && <span>• {assignee.name}</span>}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        overdue
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                      }`}
                    >
                      {formatDateVN(task.dueDate)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Activity className="h-4 w-4 text-indigo-500" />
              Hoạt động gần đây
            </h2>
            <span className="text-xs text-slate-400">{activities.length} bản ghi</span>
          </div>

          <div className="space-y-3">
            {activities.slice(0, 6).map((act) => {
              const actor = members.find((m) => m.id === act.actorId);
              return (
                <div key={act.id} className="flex items-start gap-3 text-sm">
                  <span
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: actor?.color ?? '#6366f1' }}
                  >
                    {actor?.initials ?? 'HT'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {actor?.name ?? 'Hệ thống'}
                      </span>{' '}
                      {act.action}{' '}
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        "{act.targetTitle}"
                      </span>
                    </p>
                    <span className="text-[11px] text-slate-400">
                      {formatRelativeTime(act.timestamp)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
