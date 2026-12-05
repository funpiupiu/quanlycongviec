import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coffee,
  Flame,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatPomodoroClock,
  usePomodoro,
  type PomodoroPhase,
} from '../context/PomodoroContext';
import { formatDuration } from '../utils/helpers';
import { canMoveTask } from '../utils/permissions';

const PHASE_STYLES: Record<
  PomodoroPhase,
  {
    label: string;
    ringColor: string;
    pillActive: string;
    buttonBg: string;
    badgeBg: string;
  }
> = {
  focus: {
    label: 'Tập trung',
    ringColor: '#e11d48',
    pillActive: 'bg-rose-600 text-white shadow-xs',
    buttonBg: 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25',
    badgeBg:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
  },
  shortBreak: {
    label: 'Nghỉ ngắn',
    ringColor: '#10b981',
    pillActive: 'bg-emerald-600 text-white shadow-xs',
    buttonBg: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25',
    badgeBg:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  },
  longBreak: {
    label: 'Nghỉ dài',
    ringColor: '#0284c7',
    pillActive: 'bg-sky-600 text-white shadow-xs',
    buttonBg: 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/25',
    badgeBg:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
  },
};

export function PomodoroModal() {
  const { tasks, projects, currentUser, moveTaskStatus } = useApp();
  const {
    phase,
    isRunning,
    remainingSec,
    totalSec,
    completedInCycle,
    linkedTaskId,
    isOpen,
    settings,
    stats,
    closeModal,
    openZenMode,
    toggleBrowserNotify,
    toggleRun,
    reset,
    skipPhase,
    switchPhase,
    setLinkedTaskId,
    updateSettings,
    applyPreset,
    finishAndLogEarly,
  } = usePomodoro();

  const [showSettings, setShowSettings] = useState(false);

  const openTasks = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done')
      .sort((a, b) => {
        const aMine = currentUser && a.assigneeId === currentUser.id ? 0 : 1;
        const bMine = currentUser && b.assigneeId === currentUser.id ? 0 : 1;
        if (aMine !== bMine) return aMine - bMine;
        return a.title.localeCompare(b.title);
      });
  }, [tasks, currentUser]);

  if (!isOpen) return null;

  const style = PHASE_STYLES[phase];
  const radius = 88;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0;
  const strokeDashoffset = circumference * (1 - progress);

  const elapsedSec = Math.max(0, totalSec - remainingSec);
  const earlyMinutes = Math.max(1, Math.round(elapsedSec / 60));
  const canLogEarly = phase === 'focus' && elapsedSec >= 60;

  const linkedTask = linkedTaskId
    ? tasks.find((t) => t.id === linkedTaskId) ?? null
    : null;
  const linkedProject = linkedTask
    ? projects.find((p) => p.id === linkedTask.projectId) ?? null
    : null;
  const canCompleteLinked =
    linkedTask !== null &&
    linkedTask.status !== 'done' &&
    canMoveTask(currentUser, linkedTask, linkedProject);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={closeModal}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Timer className="h-5 w-5 text-rose-600 dark:text-rose-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Bộ đếm giờ Pomodoro
            </h2>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.badgeBg}`}
            >
              {style.label}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openZenMode()}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800"
              title="Mở chế độ Tập trung Toàn màn hình (Zen Mode)"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              title={
                settings.soundEnabled
                  ? 'Tắt âm thanh thông báo'
                  : 'Bật âm thanh thông báo'
              }
            >
              {settings.soundEnabled ? (
                <Volume2 className="h-4 w-4 text-indigo-500" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`rounded-lg p-1.5 transition-colors ${
                showSettings
                  ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
              title="Cài đặt thời gian Pomodoro"
            >
              <Settings2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              title="Thu gọn (đồng hồ vẫn chạy)"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {/* Phase Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/70">
            <button
              type="button"
              onClick={() => switchPhase('focus')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                phase === 'focus'
                  ? PHASE_STYLES.focus.pillActive
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Flame className="h-3.5 w-3.5" />
              Tập trung
            </button>
            <button
              type="button"
              onClick={() => switchPhase('shortBreak')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                phase === 'shortBreak'
                  ? PHASE_STYLES.shortBreak.pillActive
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              Nghỉ ngắn
            </button>
            <button
              type="button"
              onClick={() => switchPhase('longBreak')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                phase === 'longBreak'
                  ? PHASE_STYLES.longBreak.pillActive
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Coffee className="h-3.5 w-3.5" />
              Nghỉ dài
            </button>
          </div>

          {/* Circular Countdown Ring */}
          <div className="flex flex-col items-center justify-center py-1">
            <div className="relative flex h-52 w-52 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-100 dark:text-slate-800"
                />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={style.ringColor}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-300 ease-linear"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {formatPomodoroClock(remainingSec)}
                </span>
                <span className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {style.label} • Phiên{' '}
                  {Math.min(completedInCycle + 1, settings.cyclesBeforeLongBreak)}/
                  {settings.cyclesBeforeLongBreak}
                </span>
                <div className="mt-2 flex items-center gap-1.5">
                  {Array.from({ length: settings.cyclesBeforeLongBreak }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2 w-2 rounded-full transition-colors ${
                        idx < completedInCycle
                          ? 'bg-rose-500'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Đặt lại đồng hồ"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleRun}
              className={`inline-flex min-w-[148px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-bold text-white shadow-md transition-all active:scale-[0.98] ${style.buttonBg}`}
            >
              {isRunning ? (
                <>
                  <Pause className="h-4 w-4" />
                  Tạm dừng
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Bắt đầu
                </>
              )}
            </button>

            <button
              type="button"
              onClick={skipPhase}
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              title="Chuyển sang phiên tiếp theo"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          {canLogEarly && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => void finishAndLogEarly()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Hoàn tất & Lưu {earlyMinutes} phút
              </button>
            </div>
          )}

          {/* Task Binding */}
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Công việc đang tập trung
            </label>
            <select
              value={linkedTaskId ?? ''}
              onChange={(e) => setLinkedTaskId(e.target.value || null)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">Tập trung tự do (không gắn công việc)</option>
              {openTasks.map((t) => {
                const proj = projects.find((p) => p.id === t.projectId);
                return (
                  <option key={t.id} value={t.id}>
                    {proj ? `[${proj.name}] ` : ''}
                    {t.title}
                  </option>
                );
              })}
            </select>

            {linkedTask && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  {linkedProject && (
                    <span className="inline-flex items-center gap-1 font-medium">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: linkedProject.color }}
                      />
                      {linkedProject.name}
                    </span>
                  )}
                  <span className="text-slate-400">•</span>
                  <span>
                    Đã ghi nhận:{' '}
                    <strong>{formatDuration(linkedTask.loggedMinutes ?? 0)}</strong>
                  </span>
                </div>

                {canCompleteLinked && (
                  <button
                    type="button"
                    onClick={() => void moveTaskStatus(linkedTask.id, 'done')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    Đánh dấu xong
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Collapsible Settings Drawer */}
          {showSettings && (
            <div className="space-y-3 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 dark:border-indigo-900/50 dark:bg-indigo-950/20">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Mẫu nhanh:
                </span>
                <button
                  type="button"
                  onClick={() => applyPreset(25, 5, 15)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Cổ điển 25/5
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(50, 10, 20)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Chuyên sâu 50/10
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset(15, 3, 10)}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Nhanh 15/3
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Tập trung (phút)
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={settings.focusMin}
                    onChange={(e) =>
                      updateSettings({ focusMin: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Nghỉ ngắn (phút)
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={settings.shortBreakMin}
                    onChange={(e) =>
                      updateSettings({ shortBreakMin: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Nghỉ dài (phút)
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={settings.longBreakMin}
                    onChange={(e) =>
                      updateSettings({ longBreakMin: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-700 dark:text-slate-300">
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) =>
                      updateSettings({ soundEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Âm thanh thông báo</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={settings.autoStartNext}
                    onChange={(e) =>
                      updateSettings({ autoStartNext: e.target.checked })
                    }
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Tự động chuyển phiên</span>
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={settings.browserNotifyEnabled}
                    onChange={() => void toggleBrowserNotify()}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>Thông báo trình duyệt (Desktop)</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer Stats */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-center text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
          Hôm nay: <strong className="text-slate-800 dark:text-slate-100">{stats.sessions}</strong> phiên Pomodoro •{' '}
          <strong className="text-slate-800 dark:text-slate-100">{stats.focusMinutes}</strong> phút tập trung
        </div>
      </div>
    </div>
  );
}
