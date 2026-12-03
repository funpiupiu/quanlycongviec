import { AlertCircle, Filter, Search, UserCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { TaskPriority, TaskStatus } from '../types/task';
import { PRIORITY_META, PRIORITY_ORDER, STATUS_META, STATUS_ORDER } from '../utils/helpers';

export function FilterBar() {
  const { activeView, filters, setFilters, resetFilters, members, allTags, filteredTasks } =
    useApp();

  const hasActiveFilters =
    filters.search !== '' ||
    filters.priority !== 'all' ||
    filters.status !== 'all' ||
    filters.assigneeId !== 'all' ||
    filters.tag !== 'all' ||
    filters.onlyOverdue ||
    filters.onlyMine;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200 bg-white/60 px-4 py-2.5 lg:px-6 dark:border-slate-800 dark:bg-slate-900/50">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <Filter className="h-3.5 w-3.5" />
          Bộ lọc:
        </span>

        {/* Mobile search */}
        <div className="relative sm:hidden">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Tìm..."
            className="w-32 rounded-lg border border-slate-200 bg-white py-1 pr-2 pl-7 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
          />
        </div>

        {/* Priority */}
        <select
          value={filters.priority}
          onChange={(e) =>
            setFilters((prev) => ({
              ...prev,
              priority: e.target.value as TaskPriority | 'all',
            }))
          }
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label="Lọc theo độ ưu tiên"
        >
          <option value="all">Mọi độ ưu tiên</option>
          {PRIORITY_ORDER.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_META[p].label}
            </option>
          ))}
        </select>

        {/* Status (hidden on Kanban since columns already group by status) */}
        {activeView !== 'kanban' && (
          <select
            value={filters.status}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: e.target.value as TaskStatus | 'all',
              }))
            }
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            aria-label="Lọc theo trạng thái"
          >
            <option value="all">Mọi trạng thái</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
        )}

        {/* Assignee */}
        <select
          value={filters.assigneeId}
          onChange={(e) => setFilters((prev) => ({ ...prev, assigneeId: e.target.value }))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label="Lọc theo người thực hiện"
        >
          <option value="all">Mọi thành viên</option>
          <option value="unassigned">Chưa giao</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>

        {/* Tag */}
        <select
          value={filters.tag}
          onChange={(e) => setFilters((prev) => ({ ...prev, tag: e.target.value }))}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          aria-label="Lọc theo nhãn"
        >
          <option value="all">Mọi nhãn</option>
          {allTags.map((tag) => (
            <option key={tag} value={tag}>
              #{tag}
            </option>
          ))}
        </select>

        {/* Overdue toggle */}
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, onlyOverdue: !prev.onlyOverdue }))}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
            filters.onlyOverdue
              ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          <AlertCircle className="h-3.5 w-3.5" />
          Quá hạn
        </button>

        {/* My tasks toggle */}
        <button
          type="button"
          onClick={() => setFilters((prev) => ({ ...prev, onlyMine: !prev.onlyMine }))}
          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
            filters.onlyMine
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5" />
          Việc của tôi
        </button>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
          >
            <X className="h-3.5 w-3.5" />
            Xóa bộ lọc
          </button>
        )}
      </div>

      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
        Hiển thị <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredTasks.length}</span> công việc
      </div>
    </div>
  );
}
