import React, { useEffect, useRef, useState } from 'react';
import {
  Command,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Menu,
  MoreVertical,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Upload,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatPomodoroClock, usePomodoro } from '../context/PomodoroContext';
import type { Project, Task, ViewMode } from '../types/task';
import { exportTasksToCSV, formatTimerClock } from '../utils/helpers';
import {
  canCreateTask,
  canCreateTaskInProject,
  canEditProject,
  canExportData,
  canImportOrResetData,
  canUseAI,
} from '../utils/permissions';
import { NotificationCenter } from './NotificationCenter';

interface HeaderProps {
  onOpenSidebar: () => void;
  onCreateTask: () => void;
  onEditProject: (project: Project) => void;
  onOpenCommandPalette: () => void;
  onOpenReport: () => void;
  onOpenAI: () => void;
  onSelectTask: (task: Task) => void;
}

const VIEW_TITLES: Record<ViewMode, string> = {
  today: 'Hôm nay — Tập trung công việc',
  dashboard: 'Tổng quan hiệu suất',
  kanban: 'Bảng Kanban',
  list: 'Danh sách công việc',
  eisenhower: 'Ma trận ưu tiên Eisenhower',
  timeline: 'Timeline — Lộ trình công việc',
  calendar: 'Lịch biểu công việc',
  members: 'Quản lý thành viên',
};

export function Header({
  onOpenSidebar,
  onCreateTask,
  onEditProject,
  onOpenCommandPalette,
  onOpenReport,
  onOpenAI,
  onSelectTask,
}: HeaderProps) {
  const {
    activeView,
    projects,
    tasks,
    members,
    currentUser,
    syncing,
    selectedProjectId,
    activeTimer,
    stopTimer,
    exportDataJSON,
    importDataJSON,
    resetToSeedData,
    notify,
  } = useApp();

  const {
    phase: pomoPhase,
    isRunning: pomoRunning,
    remainingSec: pomoRemaining,
    totalSec: pomoTotal,
    openModal: openPomodoro,
    toggleRun: togglePomodoro,
  } = usePomodoro();

  const pomoActive = pomoRunning || pomoRemaining < pomoTotal;
  const pomoIsFocus = pomoPhase === 'focus';

  const [menuOpen, setMenuOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const timerTask = activeTimer
    ? tasks.find((t) => t.id === activeTimer.taskId)
    : undefined;
  const showDataMenu = canExportData(currentUser) || canImportOrResetData(currentUser);

  useEffect(() => {
    if (!activeTimer) {
      setElapsedSec(0);
      return;
    }
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeTimer.startedAt) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    importDataJSON(text);
    e.target.value = '';
    setMenuOpen(false);
  };

  const handleReset = () => {
    if (window.confirm('Khôi phục lại dữ liệu mẫu ban đầu? Dữ liệu hiện tại sẽ bị thay thế.')) {
      resetToSeedData();
      setMenuOpen(false);
    }
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md lg:px-6 dark:border-slate-800 dark:bg-slate-900/80">
      {/* Left: Mobile Menu + Title */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-white">
              {VIEW_TITLES[activeView]}
            </h1>
            {selectedProject && (
              <>
                <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: selectedProject.color }}
                  />
                  {selectedProject.name}
                  <span className="text-slate-400">
                    ({selectedProject.memberIds.length})
                  </span>
                </span>
                {canEditProject(currentUser, selectedProject) && (
                  <button
                    type="button"
                    onClick={() => onEditProject(selectedProject)}
                    className="hidden items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 md:inline-flex dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    title="Quản lý thành viên & cài đặt dự án"
                  >
                    <Users className="h-3 w-3 text-indigo-500" />
                    Thành viên dự án
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right: Cloud Sync + Active Timer + Command Palette + Notifications + Create + Data Menu */}
      <div className="flex items-center gap-2">
        <span
          className="hidden items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 xl:inline-flex dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
          title="Đang kết nối & đồng bộ thời gian thực với Supabase PostgreSQL"
        >
          <Database className={`h-3.5 w-3.5 ${syncing ? 'animate-pulse' : ''}`} />
          <span>{syncing ? 'Đang đồng bộ...' : 'Cloud Sync'}</span>
        </span>

        {timerTask && (
          <div className="hidden items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 md:inline-flex dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <button
              type="button"
              onClick={() => onSelectTask(timerTask)}
              className="max-w-[130px] truncate hover:underline"
              title={timerTask.title}
            >
              {timerTask.title}
            </button>
            <span className="font-mono">{formatTimerClock(elapsedSec)}</span>
            <button
              type="button"
              onClick={stopTimer}
              className="rounded-md bg-emerald-600 p-1 text-white hover:bg-emerald-700"
              title="Dừng và lưu thời gian"
            >
              <Pause className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Pomodoro Timer Pill / Trigger */}
        {pomoActive ? (
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              pomoIsFocus
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
            }`}
          >
            <button
              type="button"
              onClick={() => openPomodoro()}
              className="inline-flex items-center gap-1.5 hover:underline"
              title="Mở bộ đếm giờ Pomodoro"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  pomoRunning ? 'animate-pulse' : ''
                } ${pomoIsFocus ? 'bg-rose-500' : 'bg-emerald-500'}`}
              />
              <span className="font-mono">{formatPomodoroClock(pomoRemaining)}</span>
            </button>
            <button
              type="button"
              onClick={togglePomodoro}
              className={`rounded-md p-1 text-white ${
                pomoIsFocus
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
              title={pomoRunning ? 'Tạm dừng Pomodoro' : 'Tiếp tục Pomodoro'}
            >
              {pomoRunning ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => openPomodoro()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-rose-300 hover:bg-rose-50/60 hover:text-rose-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-rose-700 dark:hover:text-rose-300"
            title="Mở bộ đếm giờ Pomodoro tập trung"
          >
            <Timer className="h-3.5 w-3.5 text-rose-500" />
            <span className="hidden md:inline">Pomodoro</span>
          </button>
        )}

        {/* Command Palette Trigger */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:border-indigo-300 hover:bg-white hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          title="Mở bảng lệnh nhanh (Ctrl+K)"
        >
          <Command className="h-3.5 w-3.5 text-indigo-500" />
          <span className="hidden md:inline">Tìm nhanh / Lệnh...</span>
          <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 sm:inline dark:border-slate-700 dark:bg-slate-900">
            Ctrl+K
          </kbd>
        </button>

        <NotificationCenter onSelectTask={onSelectTask} />

        {canUseAI(currentUser) && (
          <button
            type="button"
            onClick={onOpenAI}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-2.5 py-2 text-xs font-semibold text-violet-700 transition-colors hover:bg-violet-100 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300"
            title="Trợ lý AI (Quản trị viên & thành viên được cấp quyền)"
          >
            <Sparkles className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            <span className="hidden md:inline">Trợ lý AI</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenReport}
          className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          title="Tạo báo cáo nhanh (Sao chép gửi Zalo / PDF)"
        >
          <FileText className="h-3.5 w-3.5 text-indigo-500" />
          <span className="hidden md:inline">Báo cáo</span>
        </button>

        {(selectedProject
          ? canCreateTaskInProject(currentUser, selectedProject)
          : canCreateTask(currentUser)) && (
          <button
            type="button"
            onClick={onCreateTask}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 transition-colors hover:bg-indigo-700 active:scale-[0.99]"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Tạo công việc</span>
            <span className="sm:hidden">Tạo</span>
          </button>
        )}

        {showDataMenu && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Quản lý dữ liệu"
              aria-label="Tùy chọn dữ liệu"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 z-30 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                {canExportData(currentUser) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        exportTasksToCSV(tasks, projects, members);
                        notify(`Đã xuất ${tasks.length} công việc ra Excel (CSV)`);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                      <span>Xuất báo cáo Excel (CSV)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportDataJSON();
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Download className="h-4 w-4 text-indigo-500" />
                      <span>Xuất sao lưu JSON</span>
                    </button>
                  </>
                )}
                {canImportOrResetData(currentUser) && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Upload className="h-4 w-4 text-sky-500" />
                      <span>Nhập dữ liệu JSON</span>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-700" />
                    <button
                      type="button"
                      onClick={handleReset}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Khôi phục dữ liệu mẫu</span>
                    </button>
                  </>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        )}
      </div>
    </header>
  );
}
