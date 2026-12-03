import { useState } from 'react';
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { AlertTriangle, Maximize2, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskStatus } from '../types/task';
import { STATUS_META, STATUS_ORDER } from '../utils/helpers';
import {
  canAssignTaskInProject,
  canCreateTask,
  canCreateTaskInProject,
} from '../utils/permissions';
import { KanbanCard } from './KanbanCard';

interface KanbanViewProps {
  onSelectTask: (task: Task) => void;
  onCreateTaskInStatus: (status: TaskStatus) => void;
}

const WIP_STORAGE_KEY = 'qlcv_pro_kanban_wip_v1';

function KanbanColumn({
  status,
  tasks,
  allowCreate,
  wipLimit,
  onChangeWipLimit,
  onSelectTask,
  onCreateTask,
  onQuickAdd,
}: {
  status: TaskStatus;
  tasks: Task[];
  allowCreate: boolean;
  wipLimit?: number;
  onChangeWipLimit?: (limit: number) => void;
  onSelectTask: (task: Task) => void;
  onCreateTask: (status: TaskStatus) => void;
  onQuickAdd: (status: TaskStatus, title: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: status,
    data: { type: 'column', status },
  });

  const [addingInline, setAddingInline] = useState(false);
  const [inlineTitle, setInlineTitle] = useState('');
  const [editingWip, setEditingWip] = useState(false);

  const meta = STATUS_META[status];
  const hasWip = status === 'in_progress' && typeof wipLimit === 'number' && wipLimit > 0;
  const wipExceeded = hasWip && tasks.length > wipLimit;
  const wipAtLimit = hasWip && tasks.length === wipLimit;

  const handleInlineSubmit = () => {
    const trimmed = inlineTitle.trim();
    if (!trimmed) return;
    onQuickAdd(status, trimmed);
    setInlineTitle('');
    setAddingInline(false);
  };

  return (
    <div
      ref={setNodeRef}
      className={`flex max-h-full min-h-[420px] w-72 shrink-0 flex-col rounded-2xl border border-t-4 bg-slate-100/70 transition-colors lg:w-auto lg:flex-1 dark:bg-slate-900/60 ${
        meta.borderTop
      } ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-600 dark:bg-indigo-950/20'
          : wipExceeded
            ? 'border-rose-300 dark:border-rose-800'
            : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Column header */}
      <div className="flex items-center justify-between px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${meta.dotColor}`} />
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
            {meta.label}
          </h2>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold shadow-2xs ${
              wipExceeded
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                : wipAtLimit
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                  : 'bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {hasWip ? `${tasks.length}/${wipLimit}` : tasks.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {status === 'in_progress' && onChangeWipLimit && (
            <button
              type="button"
              onClick={() => setEditingWip((prev) => !prev)}
              className={`rounded-lg p-1 transition-colors ${
                editingWip
                  ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                  : 'text-slate-400 hover:bg-white hover:text-slate-600 dark:hover:bg-slate-800'
              }`}
              title="Cài đặt giới hạn WIP cột Đang làm"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </button>
          )}
          {allowCreate && (
            <button
              type="button"
              onClick={() => onCreateTask(status)}
              className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
              title={`Thêm chi tiết vào ${meta.label}`}
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {status === 'in_progress' && editingWip && onChangeWipLimit && (
        <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-indigo-800 dark:bg-slate-900">
          <span className="font-semibold text-slate-600 dark:text-slate-300">
            Giới hạn WIP:
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={20}
              value={wipLimit ?? 3}
              onChange={(e) => {
                const v = Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0)));
                onChangeWipLimit(v);
              }}
              className="w-12 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-center font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            <button
              type="button"
              onClick={() => onChangeWipLimit(0)}
              className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              Tắt
            </button>
          </div>
        </div>
      )}

      {wipExceeded && (
        <div className="mx-3 mb-2 flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>
            Vượt giới hạn WIP ({tasks.length}/{wipLimit}) — Hãy hoàn thành bớt việc đang làm!
          </span>
        </div>
      )}

      {/* Cards list */}
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2.5 overflow-y-auto px-3 pb-3">
          {tasks.length === 0 ? (
            <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-300/80 text-xs text-slate-400 dark:border-slate-700">
              Kéo thả công việc vào đây
            </div>
          ) : (
            tasks.map((task) => (
              <KanbanCard key={task.id} task={task} onSelect={onSelectTask} />
            ))
          )}
        </div>
      </SortableContext>

      {/* Column footer: Quick Inline Add */}
      {allowCreate && (
        <div className="p-2.5 pt-0">
          {addingInline ? (
            <div className="space-y-2 rounded-xl border border-indigo-200 bg-white p-2.5 shadow-sm dark:border-indigo-800 dark:bg-slate-900">
              <input
                type="text"
                autoFocus
                value={inlineTitle}
                onChange={(e) => setInlineTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleInlineSubmit();
                  } else if (e.key === 'Escape') {
                    setAddingInline(false);
                    setInlineTitle('');
                  }
                }}
                placeholder="Nhập tên công việc..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleInlineSubmit}
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                  >
                    Thêm
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingInline(false);
                      setInlineTitle('');
                    }}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Hủy"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddingInline(false);
                    onCreateTask(status);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Mở biểu mẫu đầy đủ"
                >
                  <Maximize2 className="h-3 w-3" />
                  Chi tiết
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAddingInline(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold text-slate-500 transition-colors hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm công việc
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function KanbanView({ onSelectTask, onCreateTaskInStatus }: KanbanViewProps) {
  const {
    filteredTasks,
    tasks,
    projects,
    selectedProjectId,
    currentUser,
    moveTaskStatus,
    reorderTaskInColumn,
    addTask,
    notify,
  } = useApp();
  const [wipLimit, setWipLimit] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(WIP_STORAGE_KEY);
      if (raw === null) return 3;
      const num = Number(raw);
      return Number.isFinite(num) && num >= 0 ? num : 3;
    } catch {
      return 3;
    }
  });

  const handleChangeWipLimit = (next: number) => {
    setWipLimit(next);
    try {
      localStorage.setItem(WIP_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  };
  const selectedProj = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) ?? null
    : null;
  const allowCreate = selectedProj
    ? canCreateTaskInProject(currentUser, selectedProj)
    : canCreateTask(currentUser);
  const [activeTask, setActiveTask] = useState<Task | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const taskId = String(event.active.id);
    const found = tasks.find((t) => t.id === taskId) ?? null;
    setActiveTask(found);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);

    const draggedTask = tasks.find((t) => t.id === activeId);
    if (!draggedTask) return;

    // Dropped directly on a column
    if (STATUS_ORDER.includes(overId as TaskStatus)) {
      const targetStatus = overId as TaskStatus;
      if (draggedTask.status !== targetStatus) {
        if (targetStatus === 'in_progress' && wipLimit > 0) {
          const currentInProgressCount = filteredTasks.filter(
            (t) => t.status === 'in_progress'
          ).length;
          if (currentInProgressCount + 1 > wipLimit) {
            notify(
              `Cảnh báo WIP: Cột "Đang làm" hiện có ${currentInProgressCount + 1}/${wipLimit} việc.`,
              'info'
            );
          }
        }
        moveTaskStatus(activeId, targetStatus);
      }
      return;
    }

    // Dropped onto another task card
    const targetTask = tasks.find((t) => t.id === overId);
    if (!targetTask) return;

    if (draggedTask.status !== targetTask.status) {
      if (targetTask.status === 'in_progress' && wipLimit > 0) {
        const currentInProgressCount = filteredTasks.filter(
          (t) => t.status === 'in_progress'
        ).length;
        if (currentInProgressCount + 1 > wipLimit) {
          notify(
            `Cảnh báo WIP: Cột "Đang làm" hiện có ${currentInProgressCount + 1}/${wipLimit} việc.`,
            'info'
          );
        }
      }
      moveTaskStatus(activeId, targetTask.status);
    } else if (activeId !== overId) {
      reorderTaskInColumn(activeId, overId);
    }
  };

  const handleQuickAdd = (status: TaskStatus, title: string) => {
    const targetProject = selectedProj ?? projects[0] ?? null;
    addTask({
      title,
      description: '',
      status,
      priority: 'medium',
      projectId: targetProject?.id ?? '',
      assigneeId: canAssignTaskInProject(currentUser, targetProject)
        ? null
        : currentUser?.id ?? null,
      startDate: null,
      dueDate: null,
      estimatedHours: null,
      tags: [],
      subtasks: [],
    });
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex h-full gap-4 overflow-x-auto p-4 lg:p-6">
        {STATUS_ORDER.map((status) => {
          const columnTasks = filteredTasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.order - b.order);
          return (
            <KanbanColumn
              key={status}
              status={status}
              tasks={columnTasks}
              allowCreate={allowCreate}
              wipLimit={status === 'in_progress' ? wipLimit : undefined}
              onChangeWipLimit={status === 'in_progress' ? handleChangeWipLimit : undefined}
              onSelectTask={onSelectTask}
              onCreateTask={onCreateTaskInStatus}
              onQuickAdd={handleQuickAdd}
            />
          );
        })}
      </div>

      <DragOverlay>
        {activeTask ? (
          <div className="w-72">
            <KanbanCard task={activeTask} onSelect={() => {}} isOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
