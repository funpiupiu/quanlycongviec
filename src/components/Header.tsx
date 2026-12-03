import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Menu,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { ViewMode } from '../types/task';
import {
  canCreateTask,
  canExportData,
  canImportOrResetData,
  canManageMembers,
} from '../utils/permissions';

interface HeaderProps {
  onOpenSidebar: () => void;
  onCreateTask: () => void;
  onCreateMember: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

const VIEW_TITLES: Record<ViewMode, string> = {
  dashboard: 'Tổng quan hiệu suất',
  kanban: 'Bảng Kanban',
  list: 'Danh sách công việc',
  timeline: 'Timeline — Lộ trình công việc',
  calendar: 'Lịch biểu công việc',
  members: 'Quản lý thành viên',
};

export function Header({
  onOpenSidebar,
  onCreateTask,
  onCreateMember,
  searchInputRef,
}: HeaderProps) {
  const {
    activeView,
    projects,
    currentUser,
    selectedProjectId,
    filters,
    setFilters,
    exportDataJSON,
    importDataJSON,
    resetToSeedData,
  } = useApp();

  const showDataMenu = canExportData(currentUser) || canImportOrResetData(currentUser);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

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
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700 sm:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: selectedProject.color }}
                />
                {selectedProject.name}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Search + Create + Data Menu */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="relative hidden w-56 sm:block md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Tìm công việc, thẻ... (Ctrl+K)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setFilters((prev) => ({ ...prev, search: '' }))}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Xóa tìm kiếm"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {activeView === 'members' && canManageMembers(currentUser) && (
          <button
            type="button"
            onClick={onCreateMember}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            <UserPlus className="h-4 w-4" />
            <span className="hidden sm:inline">Thêm thành viên</span>
          </button>
        )}

        {canCreateTask(currentUser) && (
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
              <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                {canExportData(currentUser) && (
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
                )}
                {canImportOrResetData(currentUser) && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Upload className="h-4 w-4 text-emerald-500" />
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
