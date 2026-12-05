import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarArrowUp,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileText,
  Link2,
  Pause,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Star,
  Timer,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePomodoro } from '../context/PomodoroContext';
import type { Task, TaskPriority, TaskRecurrence } from '../types/task';
import {
  addDays,
  formatDateVN,
  formatDuration,
  isOverdue,
  PRIORITY_META,
  RECURRENCE_META,
  RECURRENCE_ORDER,
  toISODate,
} from '../utils/helpers';
import {
  canCreateTask,
  canCreateTaskInProject,
  canEditTask,
  canMoveTask,
} from '../utils/permissions';

interface MyDayViewProps {
  onSelectTask: (task: Task) => void;
  onOpenReport: () => void;
  onOpenDailyReview: () => void;
}

const WEEKDAY_VN = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export function MyDayView({
  onSelectTask,
  onOpenReport,
  onOpenDailyReview,
}: MyDayViewProps) {
  const {
    tasks,
    projects,
    members,
    currentUser,
    selectedProjectId,
    activeTimer,
    startTimer,
    stopTimer,
    addTask,
    updateTask,
    moveTaskStatus,
    togglePinToday,
    getUnresolvedBlockers,
  } = useApp();

  const { openModal: openPomodoro } = usePomodoro();
  const [scope, setScope] = useState<'mine' | 'team'>('mine');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickOffset, setQuickOffset] = useState<0 | 1 | 3>(0);
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const [quickRecurrence, setQuickRecurrence] = useState<TaskRecurrence>('none');

  const writableProjects = useMemo(
    () => projects.filter((p) => canCreateTaskInProject(currentUser, p)),
    [projects, currentUser]
  );

  const [quickProjectId, setQuickProjectId] = useState<string>(
    () =>
      selectedProjectId ??
      writableProjects[0]?.id ??
      projects[0]?.id ??
      ''
  );

  const effectiveQuickProjectId = writableProjects.some((p) => p.id === quickProjectId)
    ? quickProjectId
    : writableProjects[0]?.id ?? '';

  const now = new Date();
  const todayISO = toISODate(now);
  const weekEndISO = toISODate(addDays(now, 7));
  const todayFormatted = `${WEEKDAY_VN[now.getDay()]}, ${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;

  const scopedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedProjectId && t.projectId !== selectedProjectId) return false;
      if (scope === 'mine' && currentUser) {
        return t.assigneeId === currentUser.id || t.createdById === currentUser.id;
      }
      return true;
    });
  }, [tasks, selectedProjectId, scope, currentUser]);

  const mitTasks = useMemo(
    () =>
      scopedTasks
        .filter((t) => t.pinnedTodayDate === todayISO)
        .sort((a, b) => {
          if (a.status === 'done' && b.status !== 'done') return 1;
          if (a.status !== 'done' && b.status === 'done') return -1;
          return PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        }),
    [scopedTasks, todayISO]
  );

  const overdueTasks = useMemo(
    () =>
      scopedTasks
        .filter((t) => isOverdue(t.dueDate, t.status))
        .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')),
    [scopedTasks]
  );

  const todayTasks = useMemo(
    () =>
      scopedTasks
        .filter((t) => {
          if (isOverdue(t.dueDate, t.status)) return false;
          if (t.dueDate === todayISO) return true;
          if (t.startDate && t.dueDate && t.startDate <= todayISO && t.dueDate >= todayISO) {
            return true;
          }
          if (t.status === 'done' && t.updatedAt.slice(0, 10) === todayISO) {
            return true;
          }
          return false;
        })
        .sort((a, b) => {
          if (a.status === 'done' && b.status !== 'done') return 1;
          if (a.status !== 'done' && b.status === 'done') return -1;
          return PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
        }),
    [scopedTasks, todayISO]
  );

  const upcomingTasks = useMemo(() => {
    const todaySet = new Set(todayTasks.map((t) => t.id));
    return scopedTasks
      .filter((t) => {
        if (t.status === 'done') return false;
        if (todaySet.has(t.id) || isOverdue(t.dueDate, t.status)) return false;
        if (!t.dueDate) return false;
        return t.dueDate > todayISO && t.dueDate <= weekEndISO;
      })
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? ''));
  }, [scopedTasks, todayTasks, todayISO, weekEndISO]);

  const todayDoneCount = todayTasks.filter((t) => t.status === 'done').length;
  const todayPct =
    todayTasks.length > 0 ? Math.round((todayDoneCount / todayTasks.length) * 100) : 0;

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickTitle.trim();
    if (!trimmed || !effectiveQuickProjectId) return;
    const targetDate = toISODate(addDays(new Date(), quickOffset));
    const created = await addTask({
      title: trimmed,
      description: '',
      status: 'todo',
      priority: quickPriority,
      projectId: effectiveQuickProjectId,
      assigneeId: currentUser?.id ?? null,
      startDate: targetDate,
      dueDate: targetDate,
      estimatedHours: null,
      recurrence: quickRecurrence,
      tags: [],
      subtasks: [],
    });
    if (created) {
      setQuickTitle('');
      setQuickRecurrence('none');
    }
  };

  const handleMoveToToday = async (task: Task) => {
    const nextStart =
      task.startDate && task.startDate <= todayISO ? task.startDate : todayISO;
    await updateTask(task.id, { startDate: nextStart, dueDate: todayISO });
  };

  const renderTaskRow = (task: Task, showMoveToday = false) => {
    const project = projects.find((p) => p.id === task.projectId) ?? null;
    const assignee = members.find((m) => m.id === task.assigneeId);
    const allowMove = canMoveTask(currentUser, task, project);
    const allowEdit = canEditTask(currentUser, task, project);
    const isDone = task.status === 'done';
    const isRunning = activeTimer?.taskId === task.id;
    const doneSubs = task.subtasks.filter((s) => s.completed).length;
    const unresolvedBlockers = getUnresolvedBlockers(task.id);

    return (
      <div
        key={task.id}
        className={`group flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
          isDone
            ? 'border-slate-100 bg-slate-50/70 opacity-75 dark:border-slate-800/70 dark:bg-slate-900/40'
            : 'border-slate-200 bg-white hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700'
        }`}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            disabled={!allowMove}
            onClick={() => moveTaskStatus(task.id, isDone ? 'todo' : 'done')}
            className="shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
            title={isDone ? 'Đánh dấu chưa xong' : 'Hoàn thành ngay'}
          >
            {isDone ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            ) : (
              <Circle className="h-5 w-5 text-slate-300 hover:text-indigo-500 dark:text-slate-600" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTask(task)}
            className="min-w-0 flex-1 text-left"
          >
            <div
              className={`truncate text-sm font-semibold ${
                isDone
                  ? 'text-slate-400 line-through dark:text-slate-500'
                  : 'text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400'
              }`}
            >
              {task.title}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              {project && (
                <span className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: project.color }}
                  />
                  {project.name}
                </span>
              )}
              {task.subtasks.length > 0 && (
                <span>
                  • {doneSubs}/{task.subtasks.length} việc con
                </span>
              )}
              {(task.loggedMinutes ?? 0) > 0 && (
                <span>• {formatDuration(task.loggedMinutes ?? 0)}</span>
              )}
              {task.recurrence && task.recurrence !== 'none' && (
                <span className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Repeat className="h-2.5 w-2.5" />
                  {RECURRENCE_META[task.recurrence].shortLabel}
                </span>
              )}
              {unresolvedBlockers.length > 0 && (
                <span
                  className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                  title={`Đang chờ ${unresolvedBlockers.length} việc tiền đề hoàn thành`}
                >
                  <Link2 className="h-2.5 w-2.5" />
                  Chờ {unresolvedBlockers.length} việc
                </span>
              )}
              {task.dueDate && (
                <span
                  className={
                    isOverdue(task.dueDate, task.status)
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

        <div className="flex items-center gap-2">
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${PRIORITY_META[task.priority].badgeClass}`}
          >
            {PRIORITY_META[task.priority].label}
          </span>

          {showMoveToday && allowEdit && (
            <button
              type="button"
              onClick={() => handleMoveToToday(task)}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
              title="Dời hạn sang hôm nay"
            >
              <CalendarArrowUp className="h-3 w-3" />
              Dời hôm nay
            </button>
          )}

          {!isDone && allowEdit && (
            <button
              type="button"
              onClick={() => void togglePinToday(task.id)}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                task.pinnedTodayDate === todayISO
                  ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'bg-slate-100 text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
              title={
                task.pinnedTodayDate === todayISO
                  ? 'Bỏ ghim khỏi 3 việc trọng tâm'
                  : 'Ghim vào 3 việc trọng tâm hôm nay (MIT)'
              }
            >
              <Star
                className={`h-3 w-3 ${
                  task.pinnedTodayDate === todayISO ? 'fill-amber-400 text-amber-500' : ''
                }`}
              />
            </button>
          )}

          {!isDone && (
            <button
              type="button"
              onClick={() => openPomodoro(task.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
              title="Tập trung Pomodoro cho việc này"
            >
              <Timer className="h-3 w-3" />
            </button>
          )}

          {!isDone && allowEdit && (
            <button
              type="button"
              onClick={() => (isRunning ? stopTimer() : startTimer(task.id))}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                isRunning
                  ? 'bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
              title={isRunning ? 'Dừng bấm giờ' : 'Bắt đầu bấm giờ'}
            >
              {isRunning ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
            </button>
          )}

          {assignee && (
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
              style={{ backgroundColor: assignee.color }}
              title={assignee.name}
            >
              {assignee.initials}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 lg:p-6">
      {/* Focus Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              <CalendarCheck className="h-4 w-4" />
              <span>{todayFormatted}</span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
              Tập trung hôm nay
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  scope === 'mine'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Việc của tôi
              </button>
              <button
                type="button"
                onClick={() => setScope('team')}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  scope === 'team'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Toàn nhóm
              </button>
            </div>

            <button
              type="button"
              onClick={() => openPomodoro()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
            >
              <Timer className="h-3.5 w-3.5" />
              Pomodoro
            </button>

            <button
              type="button"
              onClick={onOpenDailyReview}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Tổng kết ngày
            </button>

            <button
              type="button"
              onClick={onOpenReport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <FileText className="h-3.5 w-3.5" />
              Báo cáo nhanh
            </button>
          </div>
        </div>

        {/* Daily Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              Tiến độ hôm nay:{' '}
              <strong className="text-slate-800 dark:text-slate-100">
                {todayDoneCount}/{todayTasks.length} công việc
              </strong>
            </span>
            <span className="font-bold text-indigo-600 dark:text-indigo-400">
              {todayPct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${todayPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Quick Capture */}
      {canCreateTask(currentUser) && writableProjects.length > 0 && (
        <form
          onSubmit={handleQuickCreate}
          className="rounded-2xl border border-indigo-200/80 bg-white p-3.5 shadow-2xs dark:border-indigo-900/50 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="+ Thêm nhanh việc cần làm... (nhấn Enter để lưu ngay)"
              className="min-w-[220px] flex-1 bg-transparent px-2 py-1.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
            />
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm nhanh
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px] dark:border-slate-800">
            <span className="text-slate-400">Hạn:</span>
            {(
              [
                { offset: 0, label: 'Hôm nay' },
                { offset: 1, label: 'Ngày mai' },
                { offset: 3, label: '+3 ngày' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.offset}
                type="button"
                onClick={() => setQuickOffset(opt.offset)}
                className={`rounded-lg px-2 py-0.5 font-semibold transition-colors ${
                  quickOffset === opt.offset
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}

            <select
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as TaskPriority)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="medium">Ưu tiên: Trung bình</option>
              <option value="high">Ưu tiên: Cao</option>
              <option value="urgent">Ưu tiên: Khẩn cấp</option>
              <option value="low">Ưu tiên: Thấp</option>
            </select>

            <select
              value={effectiveQuickProjectId}
              onChange={(e) => setQuickProjectId(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {writableProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  Dự án: {p.name}
                </option>
              ))}
            </select>

            <select
              value={quickRecurrence}
              onChange={(e) => setQuickRecurrence(e.target.value as TaskRecurrence)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {RECURRENCE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {RECURRENCE_META[r].label}
                </option>
              ))}
            </select>
          </div>
        </form>
      )}

      {/* MIT: Top 3 Most Important Tasks Today */}
      <section className="space-y-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 dark:border-amber-900/50 dark:bg-amber-950/15">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-300">
            <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
            3 việc trọng tâm hôm nay (MIT)
          </h3>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-amber-700 shadow-2xs dark:bg-slate-900 dark:text-amber-300">
            {mitTasks.filter((t) => t.status === 'done').length}/{mitTasks.length} hoàn thành • Tối đa 3
          </span>
        </div>
        {mitTasks.length === 0 ? (
          <p className="text-xs text-amber-700/80 dark:text-amber-300/75">
            Chưa ghim việc trọng tâm nào. Nhấn biểu tượng ngôi sao (★) ở các việc bên dưới để chọn tối đa 3 việc quan trọng nhất cần xong hôm nay.
          </p>
        ) : (
          <div className="space-y-2">{mitTasks.map((t) => renderTaskRow(t))}</div>
        )}
      </section>

      {/* Bucket 1: Overdue */}
      {overdueTasks.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50/40 p-4 dark:border-rose-900/60 dark:bg-rose-950/15">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
              Quá hạn cần xử lý ({overdueTasks.length})
            </h3>
          </div>
          <div className="space-y-2">
            {overdueTasks.map((t) => renderTaskRow(t, true))}
          </div>
        </section>
      )}

      {/* Bucket 2: Today */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <Sparkles className="h-4 w-4 text-indigo-500" />
          Cần làm hôm nay ({todayTasks.length})
        </h3>
        {todayTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            Không có công việc nào đến hạn hôm nay. Hãy thêm việc mới ở ô phía trên!
          </div>
        ) : (
          <div className="space-y-2">{todayTasks.map((t) => renderTaskRow(t))}</div>
        )}
      </section>

      {/* Bucket 3: Upcoming 7 days */}
      <section className="space-y-2.5">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <CalendarClock className="h-4 w-4 text-emerald-500" />
          Sắp tới trong 7 ngày ({upcomingTasks.length})
        </h3>
        {upcomingTasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-6 text-center text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            Chưa có công việc nào trong 7 ngày tới.
          </div>
        ) : (
          <div className="space-y-2">{upcomingTasks.map((t) => renderTaskRow(t))}</div>
        )}
      </section>
    </div>
  );
}
