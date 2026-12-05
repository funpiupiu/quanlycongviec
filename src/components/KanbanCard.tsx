import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, CheckSquare, Link2, Lock, MessageSquare, Repeat, Star, Timer } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskStatus } from '../types/task';
import {
  formatDateVN,
  formatDuration,
  isDueSoon,
  isOverdue,
  PRIORITY_META,
  RECURRENCE_META,
  STATUS_META,
  STATUS_ORDER,
  toISODate,
} from '../utils/helpers';
import { canEditTask, canMoveTask } from '../utils/permissions';

interface KanbanCardProps {
  task: Task;
  onSelect: (task: Task) => void;
  isOverlay?: boolean;
}

export function KanbanCard({ task, onSelect, isOverlay = false }: KanbanCardProps) {
  const {
    projects,
    members,
    currentUser,
    activeTimer,
    moveTaskStatus,
    getUnresolvedBlockers,
  } = useApp();
  const project = projects.find((p) => p.id === task.projectId);
  const canMove = canMoveTask(currentUser, task, project);
  const canEdit = canEditTask(currentUser, task, project);
  const isTimerRunning = activeTimer?.taskId === task.id;
  const loggedMins = task.loggedMinutes ?? 0;
  const isMitToday = task.pinnedTodayDate === toISODate(new Date());
  const unresolvedBlockers = getUnresolvedBlockers(task.id);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !canMove,
    data: {
      type: 'task',
      task,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const assignee = members.find((m) => m.id === task.assigneeId);
  const priorityMeta = PRIORITY_META[task.priority];

  const totalSubtasks = task.subtasks.length;
  const doneSubtasks = task.subtasks.filter((s) => s.completed).length;
  const overdue = isOverdue(task.dueDate, task.status);
  const dueSoon = isDueSoon(task.dueDate, task.status);

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onSelect(task)}
      className={`group rounded-xl border bg-white p-3.5 shadow-2xs transition-all select-none dark:bg-slate-900 ${
        canMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
      } ${
        isDragging
          ? 'border-indigo-400 opacity-40 dark:border-indigo-600'
          : isOverlay
            ? 'rotate-1 border-indigo-400 shadow-xl ring-2 ring-indigo-500/20 dark:border-indigo-500'
            : 'border-slate-200 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:hover:border-indigo-700'
      }`}
    >
      {/* Top Row: Project & Priority */}
      <div className="mb-2 flex items-center justify-between gap-2">
        {project ? (
          <span className="inline-flex max-w-[140px] items-center gap-1.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: project.color }}
            />
            <span className="truncate">{project.name}</span>
          </span>
        ) : (
          <span />
        )}
        <span
          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${priorityMeta.badgeClass}`}
        >
          {priorityMeta.label}
        </span>
      </div>

      {/* Title */}
      <h3 className="flex items-start gap-1.5 text-sm font-semibold leading-snug text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
        {isMitToday && (
          <span title="Việc trọng tâm hôm nay (MIT)">
            <Star className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
          </span>
        )}
        <span>{task.title}</span>
      </h3>

      {/* Tags */}
      {task.tags.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1">
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Subtask progress */}
      {totalSubtasks > 0 && (
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3 w-3" />
              {doneSubtasks}/{totalSubtasks}
            </span>
            <span>{Math.round((doneSubtasks / totalSubtasks) * 100)}%</span>
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                doneSubtasks === totalSubtasks ? 'bg-emerald-500' : 'bg-indigo-500'
              }`}
              style={{ width: `${(doneSubtasks / totalSubtasks) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer: Due date, Comments, Quick Move, Assignee */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                overdue
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : dueSoon
                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Calendar className="h-3 w-3" />
              {formatDateVN(task.dueDate)}
            </span>
          )}
          {task.comments.length > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
              <MessageSquare className="h-3 w-3" />
              {task.comments.length}
            </span>
          )}
          {task.recurrence && task.recurrence !== 'none' && (
            <span
              className="inline-flex items-center gap-0.5 rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300"
              title={RECURRENCE_META[task.recurrence].label}
            >
              <Repeat className="h-2.5 w-2.5" />
              {RECURRENCE_META[task.recurrence].shortLabel}
            </span>
          )}
          {unresolvedBlockers.length > 0 && (
            <span
              className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
              title={`Đang chờ ${unresolvedBlockers.length} việc tiền đề hoàn thành`}
            >
              <Link2 className="h-2.5 w-2.5" />
              Chờ {unresolvedBlockers.length}
            </span>
          )}
          {(loggedMins > 0 || isTimerRunning) && (
            <span
              className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold ${
                isTimerRunning
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'text-slate-400'
              }`}
              title="Thời gian đã ghi nhận"
            >
              <Timer className={`h-3 w-3 ${isTimerRunning ? 'animate-pulse' : ''}`} />
              {isTimerRunning ? 'Đang chạy' : formatDuration(loggedMins)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!canEdit && (
            <span title="Chỉ xem theo phân quyền">
              <Lock className="h-3 w-3 text-slate-400" />
            </span>
          )}
          {/* Quick status select for mobile/accessibility */}
          {canMove && (
            <select
              value={task.status}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => {
                e.stopPropagation();
                moveTaskStatus(task.id, e.target.value as TaskStatus);
              }}
              aria-label="Chuyển trạng thái"
              className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-[10px] text-slate-600 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].label}
                </option>
              ))}
            </select>
          )}

          {assignee && (
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-2xs"
              style={{ backgroundColor: assignee.color }}
              title={`${assignee.name} (${assignee.role})`}
            >
              {assignee.initials}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
