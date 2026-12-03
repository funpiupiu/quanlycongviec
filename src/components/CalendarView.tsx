import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../types/task';
import {
  addDays,
  formatDateVN,
  getEffectiveDateRange,
  isOverdue,
  PRIORITY_META,
  toISODate,
} from '../utils/helpers';
import { canCreateTask } from '../utils/permissions';

interface CalendarViewProps {
  onSelectTask: (task: Task) => void;
  onCreateTaskOnDate: (isoDate: string) => void;
}

type CalendarMode = 'month' | 'week';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const MONTH_NAMES = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
}

export function CalendarView({ onSelectTask, onCreateTaskOnDate }: CalendarViewProps) {
  const { filteredTasks, projects, members, currentUser } = useApp();
  const allowCreate = canCreateTask(currentUser);
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursor, setCursor] = useState(() => new Date());
  const [overflowDayISO, setOverflowDayISO] = useState<string | null>(null);

  const todayISO = toISODate(new Date());

  const calendarDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();

    if (mode === 'week') {
      const monday = getMondayOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => {
        const cellDate = addDays(monday, i);
        return {
          date: cellDate,
          iso: toISODate(cellDate),
          inCurrentMonth: cellDate.getMonth() === month,
        };
      });
    }

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const totalDays = lastDay.getDate();
    const totalCells = Math.ceil((startOffset + totalDays) / 7) * 7;

    const cells: { date: Date; iso: string; inCurrentMonth: boolean }[] = [];
    for (let i = 0; i < totalCells; i++) {
      const cellDate = new Date(year, month, 1 - startOffset + i);
      cells.push({
        date: cellDate,
        iso: toISODate(cellDate),
        inCurrentMonth: cellDate.getMonth() === month,
      });
    }
    return cells;
  }, [cursor, mode]);

  // Expand multi-day tasks across each day in the visible grid
  const tasksByDate = useMemo(() => {
    const map = new Map<
      string,
      { task: Task; isStart: boolean; isEnd: boolean; isMultiDay: boolean }[]
    >();
    const gridISOs = new Set(calendarDays.map((c) => c.iso));

    filteredTasks.forEach((task) => {
      const range = getEffectiveDateRange(task);
      if (!range) return;
      const isMultiDay = range.start !== range.end;

      calendarDays.forEach((cell) => {
        if (!gridISOs.has(cell.iso)) return;
        if (cell.iso >= range.start && cell.iso <= range.end) {
          const list = map.get(cell.iso) ?? [];
          list.push({
            task,
            isStart: cell.iso === range.start,
            isEnd: cell.iso === range.end,
            isMultiDay,
          });
          map.set(cell.iso, list);
        }
      });
    });
    return map;
  }, [filteredTasks, calendarDays]);

  const goPrev = () => {
    setCursor((prev) =>
      mode === 'week'
        ? addDays(prev, -7)
        : new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
    );
  };

  const goNext = () => {
    setCursor((prev) =>
      mode === 'week'
        ? addDays(prev, 7)
        : new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
    );
  };

  const goToday = () => {
    setCursor(new Date());
  };

  const headerTitle = useMemo(() => {
    if (mode === 'month') {
      return `${MONTH_NAMES[cursor.getMonth()]} ${cursor.getFullYear()}`;
    }
    const start = calendarDays[0]?.date ?? cursor;
    const end = calendarDays[6]?.date ?? cursor;
    return `Tuần ${formatDateVN(toISODate(start))} – ${formatDateVN(toISODate(end))}`;
  }, [mode, cursor, calendarDays]);

  const overflowTasks = overflowDayISO ? tasksByDate.get(overflowDayISO) ?? [] : [];

  return (
    <div className="flex h-full flex-col p-4 lg:p-6">
      <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        {/* Calendar Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {headerTitle}
          </h2>
          <div className="flex items-center gap-2">
            {/* Month / Week Toggle */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setMode('month')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  mode === 'month'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Tháng
              </button>
              <button
                type="button"
                onClick={() => setMode('week')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  mode === 'week'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                Tuần
              </button>
            </div>

            <button
              type="button"
              onClick={goToday}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Hôm nay
            </button>

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={goPrev}
                className="p-1.5 text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Trước"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                className="border-l border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Sau"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/40">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div
          className={`grid flex-1 grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800 ${
            mode === 'month' ? 'auto-rows-fr' : ''
          }`}
        >
          {calendarDays.map((cell) => {
            const dayItems = tasksByDate.get(cell.iso) ?? [];
            const isToday = cell.iso === todayISO;
            const maxVisible = mode === 'week' ? 12 : 3;
            const visibleItems = dayItems.slice(0, maxVisible);
            const extraCount = dayItems.length - visibleItems.length;

            return (
              <div
                key={cell.iso}
                className={`group flex flex-col p-1.5 transition-colors ${
                  mode === 'week' ? 'min-h-[360px]' : 'min-h-[108px]'
                } ${
                  cell.inCurrentMonth || mode === 'week'
                    ? 'bg-white dark:bg-slate-900'
                    : 'bg-slate-50/60 text-slate-400 dark:bg-slate-950/40 dark:text-slate-600'
                }`}
              >
                <div className="mb-1 flex items-center justify-between px-1">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : cell.inCurrentMonth || mode === 'week'
                          ? 'text-slate-700 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {allowCreate && (
                    <button
                      type="button"
                      onClick={() => onCreateTaskOnDate(cell.iso)}
                      className="rounded p-0.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60"
                      title={`Tạo công việc ngày ${cell.iso}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  {visibleItems.map(({ task, isStart, isEnd, isMultiDay }) => {
                    const project = projects.find((p) => p.id === task.projectId);
                    const assignee = members.find((m) => m.id === task.assigneeId);
                    const overdue = isOverdue(task.dueDate, task.status);
                    const isDone = task.status === 'done';

                    if (mode === 'week') {
                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className={`flex w-full flex-col gap-1 rounded-xl border p-2 text-left transition-colors hover:border-indigo-300 ${
                            overdue
                              ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/30'
                              : isDone
                                ? 'border-slate-200 bg-slate-50 opacity-70 dark:border-slate-800 dark:bg-slate-800/40'
                                : 'border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: project?.color ?? '#6366f1' }}
                            />
                            <span
                              className={`rounded border px-1 py-0.5 text-[9px] font-semibold ${PRIORITY_META[task.priority].badgeClass}`}
                            >
                              {PRIORITY_META[task.priority].label}
                            </span>
                          </div>
                          <div
                            className={`line-clamp-2 text-xs font-semibold ${
                              isDone
                                ? 'text-slate-400 line-through'
                                : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </div>
                          {assignee && (
                            <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                              <span
                                className="flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold text-white"
                                style={{ backgroundColor: assignee.color }}
                              >
                                {assignee.initials}
                              </span>
                              <span className="truncate">{assignee.name}</span>
                            </div>
                          )}
                        </button>
                      );
                    }

                    const radiusClass = !isMultiDay
                      ? 'rounded-md'
                      : isStart && isEnd
                        ? 'rounded-md'
                        : isStart
                          ? 'rounded-l-md rounded-r-none'
                          : isEnd
                            ? 'rounded-r-md rounded-l-none'
                            : 'rounded-none';

                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTask(task)}
                        className={`flex w-full items-center gap-1.5 truncate px-1.5 py-1 text-left text-[11px] font-medium transition-opacity hover:opacity-85 ${radiusClass} ${
                          overdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : isDone
                              ? 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800 dark:text-slate-500'
                              : 'bg-indigo-50/70 text-slate-800 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: project?.color ?? '#6366f1' }}
                        />
                        <span className="truncate">{task.title}</span>
                      </button>
                    );
                  })}

                  {extraCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setOverflowDayISO(cell.iso)}
                      className="w-full rounded px-1.5 py-0.5 text-left text-[10px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                    >
                      +{extraCount} việc nữa
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overflow Day Modal */}
      {overflowDayISO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Công việc ngày {formatDateVN(overflowDayISO)} ({overflowTasks.length})
              </h3>
              <button
                type="button"
                onClick={() => setOverflowDayISO(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto p-4">
              {overflowTasks.map(({ task }) => {
                const project = projects.find((p) => p.id === task.projectId);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      setOverflowDayISO(null);
                      onSelectTask(task);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs font-semibold text-slate-800 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: project?.color ?? '#6366f1' }}
                      />
                      <span className="truncate">{task.title}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${PRIORITY_META[task.priority].badgeClass}`}
                    >
                      {PRIORITY_META[task.priority].label}
                    </span>
                  </button>
                );
              })}
            </div>
            {allowCreate && (
              <div className="flex justify-end border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const iso = overflowDayISO;
                    setOverflowDayISO(null);
                    onCreateTaskOnDate(iso);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm việc ngày này
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
