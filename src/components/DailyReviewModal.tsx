import { useEffect, useMemo, useState } from 'react';
import {
  CalendarArrowUp,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Flame,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePomodoro } from '../context/PomodoroContext';
import type { Task } from '../types/task';
import { addDays, formatDateVN, isOverdue, toISODate } from '../utils/helpers';
import { canEditTask, canMoveTask } from '../utils/permissions';

interface DailyReviewModalProps {
  onClose: () => void;
  onSelectTask: (task: Task) => void;
}

export function DailyReviewModal({ onClose, onSelectTask }: DailyReviewModalProps) {
  const {
    tasks,
    projects,
    currentUser,
    selectedProjectId,
    moveTaskStatus,
    updateTask,
    bulkUpdateTasks,
    notify,
  } = useApp();
  const { stats } = usePomodoro();

  const todayISO = toISODate(new Date());
  const tomorrowISO = toISODate(addDays(new Date(), 1));
  const noteStorageKey = `qlcv_pro_daily_note_${todayISO}`;

  const [tomorrowNote, setTomorrowNote] = useState<string>(() => {
    try {
      return localStorage.getItem(noteStorageKey) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(noteStorageKey, tomorrowNote);
    } catch {
      // Ignore storage errors
    }
  }, [noteStorageKey, tomorrowNote]);

  const myTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedProjectId && t.projectId !== selectedProjectId) return false;
      if (!currentUser) return false;
      return t.assigneeId === currentUser.id || t.createdById === currentUser.id;
    });
  }, [tasks, selectedProjectId, currentUser]);

  const completedToday = useMemo(
    () =>
      myTasks.filter(
        (t) => t.status === 'done' && t.updatedAt.slice(0, 10) === todayISO
      ),
    [myTasks, todayISO]
  );

  const mitTasks = useMemo(
    () => myTasks.filter((t) => t.pinnedTodayDate === todayISO),
    [myTasks, todayISO]
  );
  const mitDoneCount = mitTasks.filter((t) => t.status === 'done').length;

  const unfinishedTodayOrOverdue = useMemo(() => {
    return myTasks.filter((t) => {
      if (t.status === 'done') return false;
      if (t.pinnedTodayDate === todayISO) return true;
      if (isOverdue(t.dueDate, t.status)) return true;
      if (t.dueDate === todayISO) return true;
      if (t.startDate && t.dueDate && t.startDate <= todayISO && t.dueDate >= todayISO) {
        return true;
      }
      return false;
    });
  }, [myTasks, todayISO]);

  const editableUnfinishedIds = useMemo(() => {
    return unfinishedTodayOrOverdue
      .filter((t) => {
        const proj = projects.find((p) => p.id === t.projectId) ?? null;
        return canEditTask(currentUser, t, proj);
      })
      .map((t) => t.id);
  }, [unfinishedTodayOrOverdue, projects, currentUser]);

  const handleMoveAllToTomorrow = async () => {
    if (editableUnfinishedIds.length === 0) return;
    await bulkUpdateTasks(editableUnfinishedIds, {
      dueDate: tomorrowISO,
      pinnedTodayDate: null,
    });
  };

  const handleCopySummary = async () => {
    const lines: string[] = [
      `📋 TỔNG KẾT CUỐI NGÀY (${formatDateVN(todayISO)} — ${todayISO})`,
      `👤 ${currentUser?.name ?? 'Thành viên'}`,
      `✅ Hoàn thành hôm nay: ${completedToday.length} việc`,
      `⭐ Việc trọng tâm (MIT): ${mitDoneCount}/${mitTasks.length}`,
      `🍅 Tập trung Pomodoro: ${stats.sessions} phiên (${stats.focusMinutes} phút)`,
      '',
    ];

    if (completedToday.length > 0) {
      lines.push('--- ĐÃ HOÀN THÀNH ---');
      completedToday.forEach((t, i) => lines.push(`${i + 1}. ${t.title}`));
      lines.push('');
    }

    if (unfinishedTodayOrOverdue.length > 0) {
      lines.push('--- CHUYỂN SANG NGÀY MAI / CẦN XỬ LÝ ---');
      unfinishedTodayOrOverdue.forEach((t, i) => lines.push(`${i + 1}. ${t.title}`));
      lines.push('');
    }

    if (tomorrowNote.trim()) {
      lines.push(`📝 Ghi chú sáng mai: ${tomorrowNote.trim()}`);
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      notify('Đã sao chép tổng kết cuối ngày để gửi Zalo / Chat');
    } catch {
      notify('Không thể tự động sao chép, vui lòng thử lại', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <ClipboardCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Tổng kết cuối ngày (2 phút)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rà soát nhanh việc đã xong và dọn lịch cho sáng mai ({todayISO})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* 3 Stat Tiles */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Đã xong hôm nay
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {completedToday.length}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                <Star className="h-4 w-4" />
                Việc trọng tâm (MIT)
              </div>
              <div className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                {mitDoneCount}/{mitTasks.length}
              </div>
            </div>

            <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <Flame className="h-4 w-4" />
                Pomodoro hôm nay
              </div>
              <div className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                {stats.sessions} phiên{' '}
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  ({stats.focusMinutes} phút)
                </span>
              </div>
            </div>
          </div>

          {/* Completed Today */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              Đã hoàn thành hôm nay ({completedToday.length})
            </h3>
            {completedToday.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-400 dark:border-slate-800">
                Chưa có công việc nào được đánh dấu hoàn thành hôm nay.
              </p>
            ) : (
              <div className="space-y-1.5">
                {completedToday.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectTask(t);
                    }}
                    className="flex w-full items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:border-emerald-300 dark:border-emerald-900/40 dark:bg-emerald-950/15 dark:text-slate-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="truncate">{t.title}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Unfinished Today / Overdue */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Việc chưa xong / Quá hạn ({unfinishedTodayOrOverdue.length})
              </h3>
              {editableUnfinishedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleMoveAllToTomorrow()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <CalendarArrowUp className="h-3.5 w-3.5" />
                  Dời tất cả sang ngày mai ({editableUnfinishedIds.length})
                </button>
              )}
            </div>

            {unfinishedTodayOrOverdue.length === 0 ? (
              <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-4 text-center text-xs font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-emerald-300">
                Tuyệt vời! Bạn đã xử lý gọn toàn bộ công việc hôm nay.
              </div>
            ) : (
              <div className="space-y-2">
                {unfinishedTodayOrOverdue.map((t) => {
                  const proj = projects.find((p) => p.id === t.projectId) ?? null;
                  const allowEdit = canEditTask(currentUser, t, proj);
                  const allowMove = canMoveTask(currentUser, t, proj);

                  return (
                    <div
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/40"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onSelectTask(t);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-semibold text-slate-800 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400">
                          {t.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {proj ? `${proj.name} • ` : ''}
                          {t.dueDate ? formatDateVN(t.dueDate) : 'Chưa đặt hạn'}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5">
                        {allowMove && (
                          <button
                            type="button"
                            onClick={() => void moveTaskStatus(t.id, 'done')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Xong
                          </button>
                        )}
                        {allowEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateTask(t.id, {
                                dueDate: tomorrowISO,
                                pinnedTodayDate: null,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            <CalendarArrowUp className="h-3 w-3" />
                            Sang ngày mai
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Tomorrow Note */}
          <section className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Ghi chú ưu tiên cho sáng mai
            </label>
            <textarea
              rows={2}
              value={tomorrowNote}
              onChange={(e) => setTomorrowNote(e.target.value)}
              placeholder="VD: Sáng mai ưu tiên chốt thiết kế trang thanh toán và họp review 9h..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Copy className="h-3.5 w-3.5" />
            Sao chép tổng kết gửi Zalo
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Hoàn tất tổng kết
          </button>
        </div>
      </div>
    </div>
  );
}
