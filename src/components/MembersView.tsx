import {
  ArrowRight,
  Briefcase,
  Mail,
  Pencil,
  Shield,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Member, Task } from '../types/task';
import {
  ACCESS_ROLE_META,
  ACCESS_ROLE_ORDER,
  isOverdue,
  PRIORITY_META,
} from '../utils/helpers';
import {
  canAssignTaskInProject,
  canDeleteMember,
  canEditMember,
  canManageAIAccess,
  canManageMembers,
} from '../utils/permissions';

interface MembersViewProps {
  onEditMember: (member: Member) => void;
  onSelectTask: (task: Task) => void;
}

export function MembersView({
  onEditMember,
  onSelectTask,
}: MembersViewProps) {
  const {
    members,
    tasks,
    projects,
    currentUser,
    deleteMember,
    toggleMemberAIAccess,
    updateTask,
    setFilters,
    setActiveView,
    notify,
  } = useApp();

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      notify('Đã sao chép link đăng ký! Gửi cho thành viên mở và tạo tài khoản.');
    } catch {
      notify('Hãy chia sẻ đường dẫn trang web này để thành viên đăng ký.');
    }
  };

  const unassignedTasks = tasks.filter((t) => !t.assigneeId);
  const assignedCount = tasks.length - unassignedTasks.length;

  const handleViewMemberTasks = (memberId: string) => {
    setFilters((prev) => ({ ...prev, assigneeId: memberId }));
    setActiveView('kanban');
  };

  return (
    <div className="space-y-6 p-4 lg:p-6">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-slate-900 dark:text-white">
                {members.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Thành viên</div>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />

          <div>
            <div className="text-xl font-bold text-slate-900 dark:text-white">
              {assignedCount}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Việc đã giao</div>
          </div>

          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />

          <div>
            <div
              className={`text-xl font-bold ${
                unassignedTasks.length > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {unassignedTasks.length}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Việc chưa giao</div>
          </div>
        </div>

        {canManageMembers(currentUser) && (
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Mời thành viên (Sao chép link)
          </button>
        )}
      </div>

      {/* Member Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {members.map((member) => {
          const memberTasks = tasks.filter((t) => t.assigneeId === member.id);
          const total = memberTasks.length;
          const inProgress = memberTasks.filter((t) => t.status === 'in_progress').length;
          const done = memberTasks.filter((t) => t.status === 'done').length;
          const overdue = memberTasks.filter((t) => isOverdue(t.dueDate, t.status)).length;
          const pct = total > 0 ? Math.round((done / total) * 100) : 0;
          const roleMeta = ACCESS_ROLE_META[member.accessRole];
          const isSelf = currentUser?.id === member.id;
          const allowEdit = canEditMember(currentUser, member);
          const allowDelete = canDeleteMember(currentUser, member);

          return (
            <div
              key={member.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-2xs transition-shadow hover:shadow-md dark:bg-slate-900 ${
                isSelf
                  ? 'border-indigo-300 ring-1 ring-indigo-500/20 dark:border-indigo-700'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-base font-bold text-white shadow-xs"
                      style={{ backgroundColor: member.color }}
                    >
                      {member.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">
                          {member.name}
                        </h3>
                        {isSelf && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-300">
                            Bạn
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.label}
                        </span>
                        {(member.accessRole === 'admin' || member.canUseAI) && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                            <Sparkles className="h-2.5 w-2.5" />
                            Quyền AI
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <Briefcase className="h-3 w-3 shrink-0" />
                          <span className="truncate">{member.role}</span>
                        </span>
                      </div>
                      {member.email && (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                          <Mail className="h-3 w-3 shrink-0" />
                          <span className="truncate">{member.email}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {allowEdit && (
                      <button
                        type="button"
                        onClick={() => onEditMember(member)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800"
                        title="Chỉnh sửa thành viên"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                    {allowDelete && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `Xóa thành viên "${member.name}"? Các công việc đang giao cho họ sẽ chuyển sang Chưa giao.`
                            )
                          ) {
                            deleteMember(member.id);
                          }
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        title="Xóa thành viên"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Workload Stats */}
                <div className="mt-5 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/50">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {total}
                    </div>
                    <div className="text-[10px] text-slate-500">Tổng</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
                      {inProgress}
                    </div>
                    <div className="text-[10px] text-slate-500">Đang làm</div>
                  </div>
                  <div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {done}
                    </div>
                    <div className="text-[10px] text-slate-500">Xong</div>
                  </div>
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        overdue > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {overdue}
                    </div>
                    <div className="text-[10px] text-slate-500">Quá hạn</div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-3 space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Tỷ lệ hoàn thành</span>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {canManageAIAccess(currentUser) && member.accessRole !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => void toggleMemberAIAccess(member.id)}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold transition-colors ${
                      member.canUseAI
                        ? 'border-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {member.canUseAI ? 'Đã cấp AI (Thu hồi)' : 'Cấp quyền AI'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleViewMemberTasks(member.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40"
                >
                  <span>Xem công việc</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* RBAC Matrix Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <Shield className="h-4 w-4 text-indigo-500" />
          <span>Bảng phân quyền hệ thống (4 cấp độ)</span>
        </div>
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <strong>Quyền Chủ dự án:</strong> Chỉ <strong>Quản trị viên</strong> hoặc{' '}
          <strong>Chủ dự án</strong> mới có quyền xóa dự án, thêm/bớt thành viên vào dự án, giao nhiệm vụ và cập nhật công việc của mọi người trong dự án đó. Các thành viên khác chỉ thao tác trên nhiệm vụ được giao cho mình.
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ACCESS_ROLE_ORDER.map((r) => {
            const meta = ACCESS_ROLE_META[r];
            return (
              <div
                key={r}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40"
              >
                <span
                  className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                >
                  {meta.label}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {meta.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Unassigned Tasks Quick Assignment */}
      {unassignedTasks.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
            Công việc chưa giao ({unassignedTasks.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {unassignedTasks.map((task) => {
              const project = projects.find((p) => p.id === task.projectId);
              const priorityMeta = PRIORITY_META[task.priority];
              return (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-semibold text-slate-800 hover:text-indigo-600 dark:text-slate-100">
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                      {project && <span>{project.name}</span>}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${priorityMeta.badgeClass}`}
                      >
                        {priorityMeta.label}
                      </span>
                    </div>
                  </button>

                  {canAssignTaskInProject(currentUser, project) && (
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) {
                          updateTask(task.id, { assigneeId: e.target.value });
                        }
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="">+ Giao cho thành viên...</option>
                      {members
                        .filter((m) => !project || project.memberIds.includes(m.id))
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.role})
                          </option>
                        ))}
                    </select>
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
