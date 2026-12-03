import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Circle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task, TaskStatus } from '../types/task';
import {
  formatDateVN,
  isOverdue,
  PRIORITY_META,
  STATUS_META,
  STATUS_ORDER,
} from '../utils/helpers';
import { canDeleteTask, canMoveTask } from '../utils/permissions';

interface ListViewProps {
  onSelectTask: (task: Task) => void;
}

type SortKey = 'title' | 'priority' | 'dueDate' | 'status';

export function ListView({ onSelectTask }: ListViewProps) {
  const { filteredTasks, projects, members, currentUser, moveTaskStatus, deleteTask } =
    useApp();
  const [sortKey, setSortKey] = useState<SortKey>('dueDate');
  const [sortAsc, setSortAsc] = useState(true);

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

  return (
    <div className="p-4 lg:p-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <th className="w-10 px-4 py-3" />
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
                    colSpan={7}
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
                  const allowMove = canMoveTask(currentUser, task);
                  const allowDelete = canDeleteTask(currentUser, task);

                  return (
                    <tr
                      key={task.id}
                      onClick={() => onSelectTask(task)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      <td
                        className="px-4 py-3"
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
    </div>
  );
}
