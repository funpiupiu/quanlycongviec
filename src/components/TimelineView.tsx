import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../types/task';
import {
  addDays,
  diffDays,
  getEffectiveDateRange,
  isOverdue,
  parseISODate,
  STATUS_META,
  toISODate,
} from '../utils/helpers';
import { canEditTask } from '../utils/permissions';

interface TimelineViewProps {
  onSelectTask: (task: Task) => void;
}

type RangeZoom = 14 | 30 | 60;
type GroupBy = 'project' | 'member' | 'none';

const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function formatShortDDMM(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export function TimelineView({ onSelectTask }: TimelineViewProps) {
  const { filteredTasks, projects, members, currentUser, updateTask } = useApp();
  const [zoomDays, setZoomDays] = useState<RangeZoom>(30);
  const [groupBy, setGroupBy] = useState<GroupBy>('project');
  const [windowStartISO, setWindowStartISO] = useState<string>(() =>
    toISODate(addDays(new Date(), -7))
  );

  const todayISO = toISODate(new Date());

  const days = useMemo(() => {
    const startDate = parseISODate(windowStartISO);
    return Array.from({ length: zoomDays }, (_, idx) => {
      const d = addDays(startDate, idx);
      const iso = toISODate(d);
      const dayOfWeek = d.getDay();
      return {
        date: d,
        iso,
        dayNum: d.getDate(),
        monthNum: d.getMonth() + 1,
        weekday: WEEKDAY_SHORT[dayOfWeek],
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        isToday: iso === todayISO,
      };
    });
  }, [windowStartISO, zoomDays, todayISO]);

  const windowEndISO = days[days.length - 1]?.iso ?? windowStartISO;
  const colWidth = zoomDays === 60 ? 28 : zoomDays === 30 ? 40 : 56;
  const trackWidth = zoomDays * colWidth;
  const todayOffset = diffDays(windowStartISO, todayISO);

  const { scheduledTasks, unscheduledTasks } = useMemo(() => {
    const scheduled: Task[] = [];
    const unscheduled: Task[] = [];
    filteredTasks.forEach((task) => {
      if (getEffectiveDateRange(task)) {
        scheduled.push(task);
      } else {
        unscheduled.push(task);
      }
    });
    scheduled.sort((a, b) => {
      const ra = getEffectiveDateRange(a)!;
      const rb = getEffectiveDateRange(b)!;
      return ra.start.localeCompare(rb.start);
    });
    return { scheduledTasks: scheduled, unscheduledTasks: unscheduled };
  }, [filteredTasks]);

  const groups = useMemo(() => {
    if (groupBy === 'none') {
      return [{ id: 'all', label: 'Tất cả công việc', color: '#6366f1', tasks: scheduledTasks }];
    }

    if (groupBy === 'project') {
      const list = projects
        .map((proj) => ({
          id: proj.id,
          label: proj.name,
          color: proj.color,
          tasks: scheduledTasks.filter((t) => t.projectId === proj.id),
        }))
        .filter((g) => g.tasks.length > 0);
      return list;
    }

    // Group by member
    const memberGroups = members
      .map((m) => ({
        id: m.id,
        label: `${m.name} (${m.role})`,
        color: m.color,
        initials: m.initials,
        tasks: scheduledTasks.filter((t) => t.assigneeId === m.id),
      }))
      .filter((g) => g.tasks.length > 0);

    const unassigned = scheduledTasks.filter((t) => !t.assigneeId);
    if (unassigned.length > 0) {
      memberGroups.push({
        id: 'unassigned',
        label: 'Chưa giao',
        color: '#94a3b8',
        initials: '?',
        tasks: unassigned,
      });
    }
    return memberGroups;
  }, [groupBy, scheduledTasks, projects, members]);

  const shiftWindow = (deltaDays: number) => {
    setWindowStartISO((prev) => toISODate(addDays(parseISODate(prev), deltaDays)));
  };

  const snapToday = () => {
    setWindowStartISO(toISODate(addDays(new Date(), -7)));
  };

  const handleShiftTask = (task: Task, deltaDays: number) => {
    const range = getEffectiveDateRange(task);
    if (!range) return;
    const nextStart = toISODate(addDays(parseISODate(range.start), deltaDays));
    const nextEnd = toISODate(addDays(parseISODate(range.end), deltaDays));
    updateTask(task.id, { startDate: nextStart, dueDate: nextEnd });
  };

  const handleScheduleToday = (task: Task) => {
    const start = todayISO;
    const end = toISODate(addDays(new Date(), 2));
    updateTask(task.id, { startDate: start, dueDate: end });
  };

  return (
    <div className="flex h-full flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              {(
                [
                  { value: 14, label: '2 tuần' },
                  { value: 30, label: '1 tháng' },
                  { value: 60, label: '2 tháng' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setZoomDays(opt.value)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                    zoomDays === opt.value
                      ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Group By */}
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-400">Nhóm theo:</span>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as GroupBy)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="project">Dự án</option>
                <option value="member">Thành viên</option>
                <option value="none">Tất cả</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
              {formatShortDDMM(windowStartISO)} – {formatShortDDMM(windowEndISO)}
            </span>
            <button
              type="button"
              onClick={snapToday}
              className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Hôm nay
            </button>
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => shiftWindow(-7)}
                className="p-1.5 text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Lùi 1 tuần"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftWindow(7)}
                className="border-l border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Tiến 1 tuần"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Gantt Container */}
        <div className="flex-1 overflow-auto">
          <div className="min-w-max">
            {/* Header Row */}
            <div className="sticky top-0 z-20 flex border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
              <div className="sticky left-0 z-30 flex w-64 shrink-0 items-center border-r border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-500 sm:w-72 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                Công việc ({scheduledTasks.length})
              </div>
              <div className="flex" style={{ width: trackWidth }}>
                {days.map((day, idx) => {
                  const showMonth = idx === 0 || day.dayNum === 1;
                  return (
                    <div
                      key={day.iso}
                      style={{ width: colWidth }}
                      className={`flex shrink-0 flex-col items-center justify-center border-r border-slate-100 py-1.5 text-center dark:border-slate-800/80 ${
                        day.isToday
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : day.isWeekend
                            ? 'bg-slate-100/70 text-slate-400 dark:bg-slate-800/40 dark:text-slate-500'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-[9px] font-semibold uppercase">
                        {showMonth ? `T${day.monthNum}` : day.weekday}
                      </span>
                      <span
                        className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                          day.isToday ? 'bg-indigo-600 text-white' : ''
                        }`}
                      >
                        {day.dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Body Rows */}
            {groups.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Chưa có công việc nào có ngày bắt đầu hoặc hạn chót phù hợp với bộ lọc.
              </div>
            ) : (
              groups.map((group) => (
                <div key={group.id}>
                  {/* Group Header */}
                  <div className="flex border-b border-slate-100 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-800/30">
                    <div className="sticky left-0 z-10 flex w-64 shrink-0 items-center gap-2 border-r border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-800 sm:w-72 dark:border-slate-800 dark:bg-slate-900/95 dark:text-slate-100">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: group.color }}
                      />
                      <span className="truncate">{group.label}</span>
                      <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500 shadow-2xs dark:bg-slate-800 dark:text-slate-400">
                        {group.tasks.length}
                      </span>
                    </div>
                    <div className="relative" style={{ width: trackWidth }} />
                  </div>

                  {/* Task Rows */}
                  {group.tasks.map((task) => {
                    const range = getEffectiveDateRange(task)!;
                    const project = projects.find((p) => p.id === task.projectId);
                    const assignee = members.find((m) => m.id === task.assigneeId);
                    const overdue = isOverdue(task.dueDate, task.status);
                    const isDone = task.status === 'done';

                    const startOffset = diffDays(windowStartISO, range.start);
                    const endOffset = diffDays(windowStartISO, range.end);

                    const visibleStart = Math.max(0, startOffset);
                    const visibleEnd = Math.min(zoomDays - 1, endOffset);
                    const isVisible = visibleEnd >= 0 && visibleStart <= zoomDays - 1;

                    const leftPx = visibleStart * colWidth + 3;
                    const widthPx = Math.max(
                      colWidth - 6,
                      (visibleEnd - visibleStart + 1) * colWidth - 6
                    );

                    const barColor = overdue
                      ? '#e11d48'
                      : isDone
                        ? '#10b981'
                        : project?.color ?? '#6366f1';

                    const subTotal = task.subtasks.length;
                    const subDone = task.subtasks.filter((s) => s.completed).length;
                    const subPct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;

                    return (
                      <div
                        key={task.id}
                        className="group flex border-b border-slate-100 hover:bg-slate-50/70 dark:border-slate-800/80 dark:hover:bg-slate-800/30"
                      >
                        {/* Sticky Left Task Label */}
                        <div
                          onClick={() => onSelectTask(task)}
                          className="sticky left-0 z-10 flex w-64 shrink-0 cursor-pointer items-center justify-between gap-2 border-r border-slate-200 bg-white px-4 py-2.5 group-hover:bg-slate-50 sm:w-72 dark:border-slate-800 dark:bg-slate-900 dark:group-hover:bg-slate-800/60"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${STATUS_META[task.status].dotColor}`}
                              />
                              <span
                                className={`truncate text-xs font-semibold ${
                                  isDone
                                    ? 'text-slate-400 line-through'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>
                            <div className="mt-0.5 pl-4 text-[10px] text-slate-400">
                              {formatShortDDMM(range.start)} – {formatShortDDMM(range.end)}
                            </div>
                          </div>
                          {assignee && (
                            <span
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                              style={{ backgroundColor: assignee.color }}
                              title={assignee.name}
                            >
                              {assignee.initials}
                            </span>
                          )}
                        </div>

                        {/* Timeline Track */}
                        <div
                          className="relative flex items-center"
                          style={{ width: trackWidth, height: 46 }}
                        >
                          {/* Background day grid cells */}
                          <div className="pointer-events-none absolute inset-0 flex">
                            {days.map((d) => (
                              <div
                                key={d.iso}
                                style={{ width: colWidth }}
                                className={`h-full shrink-0 border-r border-slate-100/80 dark:border-slate-800/50 ${
                                  d.isWeekend ? 'bg-slate-50/60 dark:bg-slate-800/20' : ''
                                }`}
                              />
                            ))}
                          </div>

                          {/* Today vertical line */}
                          {todayOffset >= 0 && todayOffset < zoomDays && (
                            <div
                              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-indigo-500/60"
                              style={{ left: todayOffset * colWidth + colWidth / 2 }}
                            />
                          )}

                          {/* Gantt Bar */}
                          {isVisible && (
                            <div
                              onClick={() => onSelectTask(task)}
                              style={{
                                left: leftPx,
                                width: widthPx,
                                backgroundColor: barColor,
                              }}
                              title={`${task.title} (${formatShortDDMM(range.start)} - ${formatShortDDMM(range.end)})`}
                              className="group/bar relative z-10 flex h-7 cursor-pointer items-center justify-between overflow-hidden rounded-lg px-2 text-[11px] font-semibold text-white shadow-xs transition-transform hover:scale-[1.01]"
                            >
                              {/* Subtask progress fill */}
                              {subTotal > 0 && (
                                <div
                                  className="pointer-events-none absolute inset-y-0 left-0 bg-black/20"
                                  style={{ width: `${subPct}%` }}
                                />
                              )}

                              {canEditTask(currentUser, task, project) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleShiftTask(task, -1);
                                  }}
                                  className="relative z-10 hidden rounded px-0.5 text-[10px] hover:bg-black/25 group-hover/bar:inline-block"
                                  title="Lùi 1 ngày"
                                >
                                  ◀
                                </button>
                              )}

                              <span className="relative z-10 truncate px-1">
                                {task.title}
                              </span>

                              {canEditTask(currentUser, task, project) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleShiftTask(task, 1);
                                  }}
                                  className="relative z-10 hidden rounded px-0.5 text-[10px] hover:bg-black/25 group-hover/bar:inline-block"
                                  title="Tiến 1 ngày"
                                >
                                  ▶
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Unscheduled Tasks */}
      {unscheduledTasks.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Công việc chưa đặt lịch ({unscheduledTasks.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {unscheduledTasks.map((task) => {
              const proj = projects.find((p) => p.id === task.projectId) ?? null;
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="font-semibold text-slate-700 hover:text-indigo-600 dark:text-slate-200"
                  >
                    {task.title}
                  </button>
                  {canEditTask(currentUser, task, proj) && (
                    <button
                      type="button"
                      onClick={() => handleScheduleToday(task)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <CalendarPlus className="h-3 w-3" />
                      Đặt lịch hôm nay
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
