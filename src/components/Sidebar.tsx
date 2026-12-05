import {
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Crown,
  FolderKanban,
  Grid2x2,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Project, ViewMode } from '../types/task';
import { ACCESS_ROLE_META, isOverdue, toISODate } from '../utils/helpers';
import { canCreateProject, canEditProject } from '../utils/permissions';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onOpenProfile: () => void;
}

const NAV_ITEMS: { id: ViewMode; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'today', label: 'Hôm nay', icon: CalendarCheck },
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'kanban', label: 'Bảng Kanban', icon: FolderKanban },
  { id: 'list', label: 'Danh sách', icon: ListTodo },
  { id: 'eisenhower', label: 'Ma trận ưu tiên', icon: Grid2x2 },
  { id: 'timeline', label: 'Timeline', icon: CalendarRange },
  { id: 'calendar', label: 'Lịch biểu', icon: CalendarDays },
  { id: 'members', label: 'Thành viên', icon: Users },
];

export function Sidebar({
  isOpen,
  onClose,
  onCreateProject,
  onEditProject,
  onOpenProfile,
}: SidebarProps) {
  const {
    activeView,
    setActiveView,
    projects,
    tasks,
    members,
    currentUser,
    logout,
    selectedProjectId,
    setSelectedProjectId,
    theme,
    toggleTheme,
  } = useApp();

  const totalOpenTasks = tasks.filter((t) => t.status !== 'done').length;
  const todayISO = toISODate(new Date());
  const myFocusTasks = tasks.filter(
    (t) =>
      t.status !== 'done' &&
      (!currentUser || t.assigneeId === currentUser.id) &&
      (t.dueDate === todayISO || isOverdue(t.dueDate, t.status))
  );
  const myFocusCount = myFocusTasks.length;
  const hasFocusOverdue = myFocusTasks.some((t) => isOverdue(t.dueDate, t.status));

  const handleSelectView = (view: ViewMode) => {
    setActiveView(view);
    onClose();
  };

  const handleSelectProject = (projectId: string | null) => {
    setSelectedProjectId(projectId);
    onClose();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-500/30">
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              QLCV Pro
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Quản lý công việc
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Đóng thanh bên"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Chế độ xem
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {(item.id === 'today' || item.id === 'kanban' || item.id === 'members') && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      item.id === 'today' && hasFocusOverdue
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                        : isActive
                          ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-200'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {item.id === 'today'
                      ? myFocusCount
                      : item.id === 'kanban'
                        ? totalOpenTasks
                        : members.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Projects */}
        <div className="mt-7 mb-2 flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Dự án ({projects.length})
          </span>
          {canCreateProject(currentUser) && (
            <button
              type="button"
              onClick={onCreateProject}
              className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
              title="Tạo dự án mới"
            >
              <Plus className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-1">
          <button
            type="button"
            onClick={() => handleSelectProject(null)}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              selectedProjectId === null
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-tr from-indigo-500 to-emerald-400" />
              <span>Tất cả dự án</span>
            </span>
            <span className="text-xs text-slate-400">{tasks.length}</span>
          </button>

          {projects.map((project) => {
            const count = tasks.filter((t) => t.projectId === project.id).length;
            const isSelected = selectedProjectId === project.id;
            return (
              <div
                key={project.id}
                className={`group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                  isSelected
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSelectProject(project.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: project.color }}
                  />
                  <span className="truncate">{project.name}</span>
                  {project.ownerId === currentUser?.id && (
                    <span title="Bạn là chủ dự án" className="shrink-0 text-amber-500">
                      <Crown className="h-3 w-3" />
                    </span>
                  )}
                </button>
                <div className="ml-2 flex items-center gap-1">
                  {canEditProject(currentUser, project) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditProject(project);
                      }}
                      className="hidden rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 group-hover:inline-flex dark:hover:bg-slate-700 dark:hover:text-slate-200"
                      title="Quản lý dự án & thành viên"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  <span className="text-xs text-slate-400">{count}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div className="space-y-2.5 border-t border-slate-200 p-3 dark:border-slate-800">
        {currentUser && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-2 dark:border-slate-800 dark:bg-slate-800/50">
            <button
              type="button"
              onClick={() => {
                onOpenProfile();
                onClose();
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-85"
              title="Cài đặt tài khoản & đổi mật khẩu"
            >
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: currentUser.color }}
              >
                {currentUser.initials}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {currentUser.name}
                </div>
                <span
                  className={`mt-0.5 inline-block rounded border px-1.5 py-0.2 text-[10px] font-semibold ${ACCESS_ROLE_META[currentUser.accessRole].badgeClass}`}
                >
                  {ACCESS_ROLE_META[currentUser.accessRole].label}
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
            <span>{theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'}</span>
          </span>
          <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-400 shadow-xs dark:bg-slate-900">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
        <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-slate-400 dark:text-slate-500">
          <span>
            <kbd className="rounded border border-slate-200 px-1 py-0.5 font-sans dark:border-slate-700">
              Ctrl+K
            </kbd>{' '}
            Tìm
          </span>
          <span>
            <kbd className="rounded border border-slate-200 px-1 py-0.5 font-sans dark:border-slate-700">
              N
            </kbd>{' '}
            Tạo việc
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
