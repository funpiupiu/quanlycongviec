import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Circle,
  FileSpreadsheet,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskPriority, TaskStatus } from '../types/task';
import {
  exportTasksToCSV,
  formatDateVN,
  formatDuration,
  isOverdue,
  PRIORITY_META,
  PRIORITY_ORDER,
  STATUS_META,
  STATUS_ORDER,
} from '../utils/helpers';
import {
  canAssignTaskInProject,
  canDeleteTask,
  canEditTask,
  canExportData,
  canMoveTask,
} from '../utils/permissions';

interface ListViewProps {
  onSelectTask: (task: Task) => void;
}

type SortKey = 'title' | 'priority' | 'dueDate' | 'status';

export function ListView({ onSelectTask }: ListViewProps) {
  const {
    filteredTasks,
    projects,
    members,
    currentUser,
    moveTaskStatus,
    deleteTask,
    bulkUpdateTasks,
    bulkDeleteTasks,
    notify,
  } = useApp();

  const [sortKey, setSortKey] = useState<SortKey>('dueDate');
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const sortedTasks = useMemo(() => {
    const copy = [...filteredTasks];
    copy.sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'title') {
        cmp = a.title.localeCompare(b.title, 'vi');
      } else if (sortKey === 'priority') {
        cmp = PRIORITY_META[b.priority].weight - PRIORITY_META[a.priority].weight;
      } else if (sortKey === 'status') {
        cmp = STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
      } else {
        const da = a.dueDate ?? '9999-12-31';
        const db = b.dueDate ?? '9999-12-31';
        cmp = da.localeCompare(db);
      }
      return sortAsc ? cmp : -cmp;
    });
    return copy;
  }, [filteredTasks, sortKey, sortAsc]);

  const editableVisibleIds = useMemo(
    () =>
      sortedTasks
        .filter((t) => {
          const proj = projects.find((p) => p.id === t.projectId) ?? null;
          return canEditTask(currentUser, t, proj);
        })
        .map((t) => t.id),
    [sortedTasks, projects, currentUser]
  );

  const visibleSelectedIds = useMemo(() => {
    const visibleSet = new Set(editableVisibleIds);
    return selectedIds.filter((id) => visibleSet.has(id));
  }, [selectedIds, editableVisibleIds]);

  const canBulkAssign =
    visibleSelectedIds.length > 0 &&
    visibleSelectedIds.every((id) => {
      const t = sortedTasks.find((item) => item.id === id);
      const proj = t ? projects.find((p) => p.id === t.projectId) ?? null : null;
      return canAssignTaskInProject(currentUser, proj);
    });

  const allSelected =
    editableVisibleIds.length > 0 &&
    visibleSelectedIds.length === editableVisibleIds.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(editableVisibleIds);
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportCSV = () => {
    exportTasksToCSV(sortedTasks, projects, members);
    notify(`Đã xuất ${sortedTasks.length} công việc ra Excel (CSV)`);
  };

  return (
    <div className="space-y-4 p-4 pb-24 lg:p-6 lg:pb-24">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {visibleSelectedIds.length > 0
            ? `Đã chọn ${visibleSelectedIds.length} công việc`
            : 'Nhấn vào từng dòng để xem chi tiết hoặc chọn nhiều dòng để thao tác hàng loạt'}
        </div>
        {canExportData(currentUser) && (
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Xuất Excel (CSV)
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="w-10 px-3 py-3 text-center">
                  {editableVisibleIds.length > 0 && (
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      aria-label="Chọn tất cả"
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  )}
                </th>
                <th className="w-9 px-2 py-3" />
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('title')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Công việc
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('status')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Trạng thái
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('priority')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Ưu tiên
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Người thực hiện</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => handleSort('dueDate')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Hạn chót
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sortedTasks.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-12 text-center text-sm text-slate-400"
                  >
                    Không tìm thấy công việc nào phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                sortedTasks.map((task) => {
                  const project = projects.find((p) => p.id === task.projectId);
                  const assignee = members.find((m) => m.id === task.assigneeId);
                  const priorityMeta = PRIORITY_META[task.priority];
                  const overdue = isOverdue(task.dueDate, task.status);
                  const isDone = task.status === 'done';
                  const doneSubs = task.subtasks.filter((s) => s.completed).length;
                  const allowEdit = canEditTask(currentUser, task, project);
                  const allowMove = canMoveTask(currentUser, task, project);
                  const allowDelete = canDeleteTask(currentUser, task, project);
                  const isChecked = visibleSelectedIds.includes(task.id);

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className={`cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                        isChecked ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                      }`}
                    >
                      <td
                        className="px-3 py-3 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {allowEdit && (
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOne(task.id)}
                            aria-label={`Chọn ${task.title}`}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                        )}
                      </td>

                      <td
                        className="px-2 py-3"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (allowMove) {
                            moveTaskStatus(task.id, isDone ? 'todo' : 'done');
                          }
                        }}
                      >
                        {isDone ? (
                          <CheckCircle2
                            className={`h-5 w-5 text-emerald-500 ${
                              allowMove ? '' : 'opacity-60'
                            }`}
                          />
                        ) : (
                          <Circle
                            className={`h-5 w-5 text-slate-300 dark:text-slate-600 ${
                              allowMove ? 'hover:text-indigo-500' : 'opacity-50'
                            }`}
                          />
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div
                          className={`font-semibold ${
                            isDone
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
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
                              • Việc con: {doneSubs}/{task.subtasks.length}
                            </span>
                          )}
                          {(task.loggedMinutes ?? 0) > 0 && (
                            <span>• Đã làm: {formatDuration(task.loggedMinutes ?? 0)}</span>
                          )}
                        </div>
                      </td>

                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          value={task.status}
                          disabled={!allowMove}
                          onChange={(e) =>
                            moveTaskStatus(task.id, e.target.value as TaskStatus)
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 ${STATUS_META[task.status].badgeBg} ${STATUS_META[task.status].badgeText}`}
                        >
                          {STATUS_ORDER.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_META[s].label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${priorityMeta.badgeClass}`}
                        >
                          {priorityMeta.label}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {assignee ? (
                          <div className="flex items-center gap-2">
                            <span
                              className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: assignee.color }}
                            >
                              {assignee.initials}
                            </span>
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              {assignee.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Chưa giao</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-medium ${
                            overdue
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {formatDateVN(task.dueDate)}
                        </span>
                      </td>

                      <td
                        className="px-4 py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectTask(task)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                            title="Chỉnh sửa"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {allowDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa công việc "${task.title}"?`)) {
                                  deleteTask(task.id);
                                }
                              }}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                              title="Xóa"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {visibleSelectedIds.length > 0 && (
        <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
            {visibleSelectedIds.length} đã chọn
          </span>

          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                bulkUpdateTasks(visibleSelectedIds, {
                  status: e.target.value as TaskStatus,
                });
                setSelectedIds([]);
              }
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Đổi trạng thái...</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>

          <select
            value=""
            onChange={(e) => {
              if (e.target.value) {
                bulkUpdateTasks(visibleSelectedIds, {
                  priority: e.target.value as TaskPriority,
                });
                setSelectedIds([]);
              }
            }}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">Đổi ưu tiên...</option>
            {PRIORITY_ORDER.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </select>

          {canBulkAssign && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  bulkUpdateTasks(visibleSelectedIds, {
                    assigneeId: e.target.value === 'unassigned' ? null : e.target.value,
                  });
                  setSelectedIds([]);
                }
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="">Giao cho...</option>
              <option value="unassigned">Chưa giao</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `Xóa ${visibleSelectedIds.length} công việc đã chọn?`
                )
              ) {
                bulkDeleteTasks(visibleSelectedIds);
                setSelectedIds([]);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Xóa
          </button>

          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Bỏ chọn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
