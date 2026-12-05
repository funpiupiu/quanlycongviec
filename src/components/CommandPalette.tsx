import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Grid2x2,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Maximize2,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Timer,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePomodoro } from '../context/PomodoroContext';
import type { Task } from '../types/task';
import { exportTasksToCSV, STATUS_META } from '../utils/helpers';
import { canCreateTask, canExportData, canUseAI } from '../utils/permissions';

interface CommandPaletteProps {
  onClose: () => void;
  onSelectTask: (task: Task) => void;
  onCreateTask: () => void;
  onOpenProfile: () => void;
  onOpenReport: () => void;
  onOpenDailyReview: () => void;
  onOpenAI: () => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  onRun: () => void;
}

export function CommandPalette({
  onClose,
  onSelectTask,
  onCreateTask,
  onOpenProfile,
  onOpenReport,
  onOpenDailyReview,
  onOpenAI,
}: CommandPaletteProps) {
  const {
    tasks,
    projects,
    members,
    currentUser,
    theme,
    toggleTheme,
    setActiveView,
    setSelectedProjectId,
    setFilters,
    logout,
    notify,
  } = useApp();
  const { openModal: openPomodoro, openZenMode } = usePomodoro();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const actions: PaletteItem[] = [
      ...(canCreateTask(currentUser)
        ? [
            {
              id: 'act_new_task',
              group: 'Hành động nhanh',
              label: 'Tạo công việc mới',
              subtitle: 'Phím tắt: N',
              icon: <Plus className="h-4 w-4 text-indigo-500" />,
              onRun: () => {
                onClose();
                onCreateTask();
              },
            },
          ]
        : []),
      {
        id: 'act_my_tasks',
        group: 'Hành động nhanh',
        label: 'Lọc / Bỏ lọc "Việc của tôi"',
        subtitle: 'Xem các công việc giao cho bạn',
        icon: <UserCheck className="h-4 w-4 text-emerald-500" />,
        onRun: () => {
          setFilters((prev) => ({ ...prev, onlyMine: !prev.onlyMine }));
          setActiveView('kanban');
          onClose();
        },
      },
      {
        id: 'act_view_today',
        group: 'Điều hướng',
        label: 'Mở Hôm nay (Tập trung)',
        icon: <CalendarCheck className="h-4 w-4 text-indigo-500" />,
        onRun: () => {
          setActiveView('today');
          onClose();
        },
      },
      ...(canUseAI(currentUser)
        ? [
            {
              id: 'act_ai_assistant',
              group: 'Hành động nhanh',
              label: 'Mở Trợ lý AI',
              subtitle: 'Tạo việc tự nhiên • Kế hoạch hôm nay • Hỏi-đáp dự án',
              icon: <Sparkles className="h-4 w-4 text-violet-500" />,
              onRun: () => {
                onClose();
                onOpenAI();
              },
            },
          ]
        : []),
      {
        id: 'act_pomodoro',
        group: 'Hành động nhanh',
        label: 'Mở bộ đếm giờ Pomodoro tập trung',
        subtitle: '25 phút tập trung • 5 phút nghỉ',
        icon: <Timer className="h-4 w-4 text-rose-500" />,
        onRun: () => {
          onClose();
          openPomodoro();
        },
      },
      {
        id: 'act_zen_mode',
        group: 'Hành động nhanh',
        label: 'Chế độ Tập trung Toàn màn hình (Zen Mode)',
        subtitle: 'Ẩn thanh bên • Chỉ giữ 1 việc & đồng hồ Pomodoro',
        icon: <Maximize2 className="h-4 w-4 text-indigo-500" />,
        onRun: () => {
          onClose();
          openZenMode();
        },
      },
      {
        id: 'act_daily_review',
        group: 'Hành động nhanh',
        label: 'Tổng kết cuối ngày (Daily Review)',
        subtitle: 'Rà soát việc đã xong & dời việc sang ngày mai',
        icon: <ClipboardCheck className="h-4 w-4 text-emerald-500" />,
        onRun: () => {
          onClose();
          onOpenDailyReview();
        },
      },
      {
        id: 'act_report',
        group: 'Hành động nhanh',
        label: 'Tạo Báo cáo nhanh (Gửi Zalo / PDF)',
        icon: <FileText className="h-4 w-4 text-emerald-500" />,
        onRun: () => {
          onClose();
          onOpenReport();
        },
      },
      {
        id: 'act_view_dashboard',
        group: 'Điều hướng',
        label: 'Mở Tổng quan (Dashboard)',
        icon: <LayoutDashboard className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('dashboard');
          onClose();
        },
      },
      {
        id: 'act_view_kanban',
        group: 'Điều hướng',
        label: 'Mở Bảng Kanban',
        icon: <FolderKanban className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('kanban');
          onClose();
        },
      },
      {
        id: 'act_view_list',
        group: 'Điều hướng',
        label: 'Mở Danh sách công việc',
        icon: <ListTodo className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('list');
          onClose();
        },
      },
      {
        id: 'act_view_eisenhower',
        group: 'Điều hướng',
        label: 'Mở Ma trận ưu tiên (Eisenhower)',
        subtitle: '4 ô: Làm ngay • Lên lịch • Giao việc • Để sau',
        icon: <Grid2x2 className="h-4 w-4 text-rose-500" />,
        onRun: () => {
          setActiveView('eisenhower');
          onClose();
        },
      },
      {
        id: 'act_view_timeline',
        group: 'Điều hướng',
        label: 'Mở Timeline (Lộ trình)',
        icon: <CalendarRange className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('timeline');
          onClose();
        },
      },
      {
        id: 'act_view_calendar',
        group: 'Điều hướng',
        label: 'Mở Lịch biểu (Calendar)',
        icon: <CalendarDays className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('calendar');
          onClose();
        },
      },
      {
        id: 'act_view_members',
        group: 'Điều hướng',
        label: 'Mở Quản lý thành viên',
        icon: <Users className="h-4 w-4 text-slate-500" />,
        onRun: () => {
          setActiveView('members');
          onClose();
        },
      },
      ...(canExportData(currentUser)
        ? [
            {
              id: 'act_export_csv',
              group: 'Hành động nhanh',
              label: 'Xuất danh sách công việc ra Excel (CSV)',
              icon: <FileSpreadsheet className="h-4 w-4 text-emerald-600" />,
              onRun: () => {
                exportTasksToCSV(tasks, projects, members);
                notify('Đã xuất báo cáo Excel (CSV)');
                onClose();
              },
            },
          ]
        : []),
      {
        id: 'act_theme',
        group: 'Hành động nhanh',
        label:
          theme === 'dark' ? 'Chuyển sang Chế độ sáng' : 'Chuyển sang Chế độ tối',
        icon:
          theme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-indigo-500" />
          ),
        onRun: () => {
          toggleTheme();
          onClose();
        },
      },
      {
        id: 'act_profile',
        group: 'Tài khoản',
        label: 'Hồ sơ cá nhân & Đổi mật khẩu',
        icon: <User className="h-4 w-4 text-indigo-500" />,
        onRun: () => {
          onClose();
          onOpenProfile();
        },
      },
      {
        id: 'act_logout',
        group: 'Tài khoản',
        label: 'Đăng xuất',
        icon: <LogOut className="h-4 w-4 text-rose-500" />,
        onRun: () => {
          onClose();
          logout();
        },
      },
    ];

    actions.forEach((a) => {
      if (
        !q ||
        a.label.toLowerCase().includes(q) ||
        (a.subtitle ?? '').toLowerCase().includes(q)
      ) {
        list.push(a);
      }
    });

    // Matching tasks
    tasks
      .filter((t) => {
        if (!q) return false;
        return (
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.toLowerCase().includes(q))
        );
      })
      .slice(0, 6)
      .forEach((task) => {
        const proj = projects.find((p) => p.id === task.projectId);
        list.push({
          id: `task_${task.id}`,
          group: 'Công việc',
          label: task.title,
          subtitle: `${proj?.name ?? ''} • ${STATUS_META[task.status].label}`,
          icon: (
            <span
              className={`h-2.5 w-2.5 rounded-full ${STATUS_META[task.status].dotColor}`}
            />
          ),
          onRun: () => {
            onClose();
            onSelectTask(task);
          },
        });
      });

    // Matching projects
    projects
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((proj) => {
        list.push({
          id: `proj_${proj.id}`,
          group: 'Dự án',
          label: proj.name,
          subtitle: 'Lọc theo dự án này',
          icon: (
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: proj.color }}
            />
          ),
          onRun: () => {
            setSelectedProjectId(proj.id);
            setActiveView('kanban');
            onClose();
          },
        });
      });

    // Matching members
    if (q) {
      members
        .filter(
          (m) =>
            m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)
        )
        .slice(0, 4)
        .forEach((m) => {
          list.push({
            id: `mem_${m.id}`,
            group: 'Thành viên',
            label: m.name,
            subtitle: m.role,
            icon: (
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white"
                style={{ backgroundColor: m.color }}
              >
                {m.initials}
              </span>
            ),
            onRun: () => {
              setFilters((prev) => ({ ...prev, assigneeId: m.id }));
              setActiveView('kanban');
              onClose();
            },
          });
        });
    }

    return list;
  }, [
    query,
    tasks,
    projects,
    members,
    currentUser,
    theme,
    toggleTheme,
    setActiveView,
    setSelectedProjectId,
    setFilters,
    logout,
    notify,
    onClose,
    onCreateTask,
    onSelectTask,
    onOpenProfile,
    onOpenReport,
    onOpenDailyReview,
    onOpenAI,
    openPomodoro,
    openZenMode,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length > 0 ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onRun();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-16 backdrop-blur-xs sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-indigo-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tìm nhanh công việc, dự án, thành viên hoặc lệnh..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-400">
              Không tìm thấy kết quả phù hợp.
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item, idx) => {
                const isSelected = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.onRun}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center">
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {item.label}
                        </div>
                        {item.subtitle && (
                          <div className="truncate text-[11px] text-slate-400">
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {item.group}
                      </span>
                      {isSelected && <ArrowRight className="h-3.5 w-3.5 text-indigo-500" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <span>↑↓ Di chuyển • Enter Chọn</span>
          <span>Esc Đóng</span>
        </div>
      </div>
    </div>
  );
}
