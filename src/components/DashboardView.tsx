import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Clock,
  Crown,
  FileText,
  FolderKanban,
  Layers,
  Timer,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../types/task';
import {
  ACCESS_ROLE_META,
  formatDateVN,
  formatDuration,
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
  onOpenReport: () => void;
}

export function DashboardView({ onSelectTask, onOpenReport }: DashboardViewProps) {
  const {
    tasks,
    projects,
    members,
    activities,
    currentUser,
    selectedProjectId,
    setSelectedProjectId,
    setActiveView,
    setFilters,
    resetFilters,
  } = useApp();

  const scopedTasks = selectedProjectId
    ? tasks.filter((t) => t.projectId === selectedProjectId)
    : tasks;

  const total = scopedTasks.length;
  const inProgressCount = scopedTasks.filter((t) => t.status === 'in_progress').length;
  const doneCount = scopedTasks.filter((t) => t.status === 'done').length;
  const overdueTasks = scopedTasks.filter((t) => isOverdue(t.dueDate, t.status));
  const completionRate = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const myTasks = currentUser
    ? tasks.filter((t) => t.assigneeId === currentUser.id)
    : [];
  const myOpenTasks = myTasks.filter((t) => t.status !== 'done').length;
  const myOverdueTasks = myTasks.filter((t) => isOverdue(t.dueDate, t.status)).length;
  const totalLoggedMinutes = scopedTasks.reduce(
    (sum, t) => sum + (t.loggedMinutes ?? 0),
    0
  );

  const upcomingAndOverdue = scopedTasks
    .filter((t) => t.status !== 'done' && t.dueDate !== null)
    .filter((t) => isOverdue(t.dueDate, t.status) || isDueSoon(t.dueDate, t.status))
    .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
    .slice(0, 6);

  // SVG Ring math
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionRate / 100) * circumference;

  const maxMemberTasks = Math.max(
    1,
    ...members.map((m) => scopedTasks.filter((t) => t.assigneeId === m.id).length)
  );

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Personal Welcome Banner */}
      {currentUser && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50 via-white to-sky-50 p-5 shadow-2xs dark:border-indigo-900/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900">
          <div className="flex items-center gap-3.5">
            <span
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-sm"
              style={{ backgroundColor: currentUser.color }}
            >
              {currentUser.initials}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  Xin chào, {currentUser.name}
                </h2>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ACCESS_ROLE_META[currentUser.accessRole].badgeClass}`}
                >
                  {ACCESS_ROLE_META[currentUser.accessRole].label}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
                <span>
                  <strong className="text-indigo-600 dark:text-indigo-400">
                    {myOpenTasks}
                  </strong>{' '}
                  việc đang phụ trách
                </span>
                {myOverdueTasks > 0 && (
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    • {myOverdueTasks} việc quá hạn
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <Timer className="h-3.5 w-3.5" />
                  Đã ghi nhận: <strong>{formatDuration(totalLoggedMinutes)}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFilters((prev) => ({ ...prev, onlyMine: true }));
                setActiveView('kanban');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Xem việc của tôi
            </button>
            <button
              type="button"
              onClick={() => setActiveView('timeline')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <CalendarRange className="h-3.5 w-3.5" />
              Mở Timeline
            </button>
            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <FileText className="h-3.5 w-3.5" />
              Báo cáo nhanh
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards (Clickable Drill-down) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            resetFilters();
            setActiveView('list');
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition-all hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
        >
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
        </button>

        <button
          type="button"
          onClick={() => {
            resetFilters();
            setFilters((prev) => ({ ...prev, status: 'in_progress' }));
            setActiveView('list');
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition-all hover:border-blue-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
        >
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
        </button>

        <button
          type="button"
          onClick={() => {
            resetFilters();
            setFilters((prev) => ({ ...prev, status: 'done' }));
            setActiveView('list');
          }}
          className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xs transition-all hover:border-emerald-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
        >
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
        </button>

        <button
          type="button"
          onClick={() => {
            resetFilters();
            setFilters((prev) => ({ ...prev, onlyOverdue: true }));
            setActiveView('list');
          }}
          className={`rounded-2xl border p-5 text-left shadow-2xs transition-all hover:shadow-md ${
            overdueTasks.length > 0
              ? 'border-rose-200 bg-rose-50/40 hover:border-rose-400 dark:border-rose-900/60 dark:bg-rose-950/20'
              : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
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
              {overdueTasks.length > 0 ? 'nhấn để xử lý ngay' : 'không có việc trễ hạn'}
            </span>
          </div>
        </button>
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

      {/* Project Health & Team Workload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Project Health */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <FolderKanban className="h-4 w-4 text-indigo-500" />
              Tiến độ theo dự án
            </h2>
            <span className="text-xs text-slate-400">Nhấn để mở bảng Kanban</span>
          </div>
          <div className="space-y-3">
            {projects.map((proj) => {
              const projTasks = tasks.filter((t) => t.projectId === proj.id);
              const projDone = projTasks.filter((t) => t.status === 'done').length;
              const projPct =
                projTasks.length > 0 ? Math.round((projDone / projTasks.length) * 100) : 0;
              const logged = projTasks.reduce((s, t) => s + (t.loggedMinutes ?? 0), 0);
              const estHours = projTasks.reduce((s, t) => s + (t.estimatedHours ?? 0), 0);
              const owner = members.find((m) => m.id === proj.ownerId);

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setSelectedProjectId(proj.id);
                    setActiveView('kanban');
                  }}
                  className="w-full rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-left transition-colors hover:border-indigo-200 hover:bg-indigo-50/30 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-indigo-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: proj.color }}
                      />
                      {proj.name}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {projDone}/{projTasks.length} ({projPct}%)
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${projPct}%`, backgroundColor: proj.color }}
                    />
                  </div>
                  <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Crown className="h-3 w-3 text-amber-500" />
                      {owner?.name ?? 'Chủ dự án'} • {proj.memberIds.length} thành viên
                    </span>
                    <span>
                      Đã làm: {formatDuration(logged)}
                      {estHours > 0 ? ` / ${estHours}g` : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Team Workload */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Users className="h-4 w-4 text-emerald-500" />
              Khối lượng theo thành viên
            </h2>
            <button
              type="button"
              onClick={() => setActiveView('members')}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Quản lý
            </button>
          </div>
          <div className="space-y-3.5">
            {members.map((m) => {
              const mTasks = scopedTasks.filter((t) => t.assigneeId === m.id);
              const mDone = mTasks.filter((t) => t.status === 'done').length;
              const mOpen = mTasks.length - mDone;
              const totalWidth = Math.round((mTasks.length / maxMemberTasks) * 100);
              const doneRatio = mTasks.length > 0 ? (mDone / mTasks.length) * 100 : 0;

              return (
                <div key={m.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                        style={{ backgroundColor: m.color }}
                      >
                        {m.initials}
                      </span>
                      {m.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {mDone}
                      </strong>{' '}
                      xong • <strong>{mOpen}</strong> còn lại
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="flex h-full overflow-hidden rounded-full bg-indigo-400/70 transition-all duration-500"
                      style={{ width: `${totalWidth}%` }}
                    >
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${doneRatio}%` }}
                      />
                    </div>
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
