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
import { Maximize2, Plus, X } from 'lucide-react';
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

function KanbanColumn({
  status,
  tasks,
  allowCreate,
  onSelectTask,
  onCreateTask,
  onQuickAdd,
}: {
  status: TaskStatus;
  tasks: Task[];
  allowCreate: boolean;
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

  const meta = STATUS_META[status];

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
          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs dark:bg-slate-800 dark:text-slate-300">
            {tasks.length}
          </span>
        </div>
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
  } = useApp();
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
        moveTaskStatus(activeId, targetStatus);
      }
      return;
    }

    // Dropped onto another task card
    const targetTask = tasks.find((t) => t.id === overId);
    if (!targetTask) return;

    if (draggedTask.status !== targetTask.status) {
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
