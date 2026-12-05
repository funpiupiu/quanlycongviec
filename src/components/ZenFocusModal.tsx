import {
  CheckCircle2,
  CheckSquare,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatPomodoroClock, usePomodoro } from '../context/PomodoroContext';
import { formatDuration } from '../utils/helpers';
import { canEditTask, canMoveTask } from '../utils/permissions';

export function ZenFocusModal() {
  const { tasks, projects, currentUser, toggleSubtask, moveTaskStatus } = useApp();
  const {
    phase,
    isRunning,
    remainingSec,
    totalSec,
    completedInCycle,
    linkedTaskId,
    isZenMode,
    settings,
    stats,
    closeZenMode,
    toggleRun,
    reset,
    skipPhase,
    updateSettings,
    finishAndLogEarly,
  } = usePomodoro();

  if (!isZenMode) return null;

  const linkedTask = linkedTaskId
    ? tasks.find((t) => t.id === linkedTaskId) ?? null
    : null;
  const linkedProject = linkedTask
    ? projects.find((p) => p.id === linkedTask.projectId) ?? null
    : null;

  const allowEditTask = linkedTask
    ? canEditTask(currentUser, linkedTask, linkedProject)
    : false;
  const allowCompleteTask =
    linkedTask !== null &&
    linkedTask.status !== 'done' &&
    canMoveTask(currentUser, linkedTask, linkedProject);

  const radius = 110;
  const circumference = 2 * Math.PI * radius;
  const progress = totalSec > 0 ? Math.max(0, Math.min(1, remainingSec / totalSec)) : 0;
  const strokeDashoffset = circumference * (1 - progress);
  const elapsedSec = Math.max(0, totalSec - remainingSec);
  const earlyMinutes = Math.max(1, Math.round(elapsedSec / 60));
  const canLogEarly = phase === 'focus' && elapsedSec >= 60;

  const phaseLabel =
    phase === 'focus'
      ? 'Đang tập trung sâu'
      : phase === 'shortBreak'
        ? 'Nghỉ ngắn'
        : 'Nghỉ dài';
  const ringColor =
    phase === 'focus' ? '#f43f5e' : phase === 'shortBreak' ? '#10b981' : '#38bdf8';

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isRunning ? 'animate-pulse' : ''
            } ${phase === 'focus' ? 'bg-rose-500' : 'bg-emerald-500'}`}
          />
          <span className="text-sm font-bold tracking-wide text-slate-200">
            Chế độ Tập trung (Zen Mode)
          </span>
          <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-slate-400">
            {phaseLabel} • Hôm nay: {stats.sessions} phiên ({stats.focusMinutes} phút)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
            title={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-indigo-400" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={closeZenMode}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            <Minimize2 className="h-4 w-4" />
            Thoát Zen Mode (Esc)
          </button>
        </div>
      </div>

      {/* Center Content */}
      <div className="flex flex-1 flex-col items-center justify-center gap-8 overflow-y-auto px-6 py-4">
        <div className="flex flex-col items-center">
          <div className="relative flex h-64 w-64 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 250 250">
              <circle
                cx="125"
                cy="125"
                r={radius}
                fill="none"
                stroke="#1e293b"
                strokeWidth="10"
              />
              <circle
                cx="125"
                cy="125"
                r={radius}
                fill="none"
                stroke={ringColor}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-5xl font-extrabold tracking-tight text-white">
                {formatPomodoroClock(remainingSec)}
              </span>
              <span className="mt-2 text-xs font-medium text-slate-400">
                Phiên {Math.min(completedInCycle + 1, settings.cyclesBeforeLongBreak)}/
                {settings.cyclesBeforeLongBreak}
              </span>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-slate-300 hover:bg-slate-800"
              title="Đặt lại đồng hồ"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={toggleRun}
              className={`inline-flex min-w-[164px] items-center justify-center gap-2 rounded-xl px-7 py-3 text-sm font-bold text-white shadow-lg transition-all active:scale-[0.98] ${
                phase === 'focus'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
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
              className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-slate-300 hover:bg-slate-800"
              title="Chuyển phiên tiếp theo"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          {canLogEarly && (
            <button
              type="button"
              onClick={() => void finishAndLogEarly()}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-emerald-800 bg-emerald-950/60 px-4 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Hoàn tất & Lưu {earlyMinutes} phút
            </button>
          )}
        </div>

        {/* Linked Task Focus Card */}
        {linkedTask ? (
          <div className="w-full max-w-xl space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {linkedProject && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: linkedProject.color }}
                    />
                    {linkedProject.name}
                  </span>
                )}
                <h2 className="mt-1 text-lg font-bold text-white">
                  {linkedTask.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Đã ghi nhận: {formatDuration(linkedTask.loggedMinutes ?? 0)}
                  {linkedTask.estimatedHours
                    ? ` / Ước tính ${linkedTask.estimatedHours}g`
                    : ''}
                </p>
              </div>

              {allowCompleteTask && (
                <button
                  type="button"
                  onClick={() => void moveTaskStatus(linkedTask.id, 'done')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Hoàn thành việc này
                </button>
              )}
            </div>

            {linkedTask.subtasks.length > 0 && (
              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Các bước thực hiện ({linkedTask.subtasks.filter((s) => s.completed).length}/
                  {linkedTask.subtasks.length})
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {linkedTask.subtasks.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      disabled={!allowEditTask}
                      onClick={() => void toggleSubtask(linkedTask.id, sub.id)}
                      className="flex w-full items-center gap-2.5 rounded-lg bg-slate-950/60 px-3 py-2 text-left text-xs transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {sub.completed ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                      <span
                        className={
                          sub.completed
                            ? 'text-slate-500 line-through'
                            : 'text-slate-200'
                        }
                      >
                        {sub.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-5 py-3 text-xs text-slate-400">
            Đang ở chế độ tập trung tự do. Bạn có thể chọn công việc cụ thể trong hộp thoại Pomodoro.
          </div>
        )}
      </div>
    </div>
  );
}
