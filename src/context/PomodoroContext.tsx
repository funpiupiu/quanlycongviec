import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useApp } from './AppContext';
import { toISODate } from '../utils/helpers';

export type PomodoroPhase = 'focus' | 'shortBreak' | 'longBreak';

export interface PomodoroSettings {
  focusMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  cyclesBeforeLongBreak: number;
  soundEnabled: boolean;
  autoStartNext: boolean;
  browserNotifyEnabled: boolean;
}

export interface PomodoroDailyStats {
  date: string;
  sessions: number;
  focusMinutes: number;
}

const SETTINGS_STORAGE_KEY = 'qlcv_pro_pomodoro_settings_v1';
const STATS_STORAGE_KEY = 'qlcv_pro_pomodoro_stats_v1';
const DEFAULT_DOC_TITLE = 'QLCV Pro — Quản lý công việc';

const DEFAULT_SETTINGS: PomodoroSettings = {
  focusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  cyclesBeforeLongBreak: 4,
  soundEnabled: true,
  autoStartNext: false,
  browserNotifyEnabled: false,
};

const PHASE_LABELS: Record<PomodoroPhase, string> = {
  focus: 'Tập trung',
  shortBreak: 'Nghỉ ngắn',
  longBreak: 'Nghỉ dài',
};

function clampInt(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function loadSettings(): PomodoroSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PomodoroSettings>;
    return {
      focusMin: clampInt(parsed.focusMin ?? 25, 1, 120, 25),
      shortBreakMin: clampInt(parsed.shortBreakMin ?? 5, 1, 30, 5),
      longBreakMin: clampInt(parsed.longBreakMin ?? 15, 5, 60, 15),
      cyclesBeforeLongBreak: clampInt(parsed.cyclesBeforeLongBreak ?? 4, 2, 8, 4),
      soundEnabled: parsed.soundEnabled ?? true,
      autoStartNext: parsed.autoStartNext ?? false,
      browserNotifyEnabled: parsed.browserNotifyEnabled ?? false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadTodayStats(): PomodoroDailyStats {
  const today = toISODate(new Date());
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return { date: today, sessions: 0, focusMinutes: 0 };
    const parsed = JSON.parse(raw) as Partial<PomodoroDailyStats>;
    if (parsed.date !== today) {
      return { date: today, sessions: 0, focusMinutes: 0 };
    }
    return {
      date: today,
      sessions: Math.max(0, Number(parsed.sessions) || 0),
      focusMinutes: Math.max(0, Number(parsed.focusMinutes) || 0),
    };
  } catch {
    return { date: today, sessions: 0, focusMinutes: 0 };
  }
}

function getPhaseDurationSec(phase: PomodoroPhase, settings: PomodoroSettings): number {
  if (phase === 'focus') return settings.focusMin * 60;
  if (phase === 'shortBreak') return settings.shortBreakMin * 60;
  return settings.longBreakMin * 60;
}

export function formatPomodoroClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playChime(phase: PomodoroPhase): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = phase === 'focus' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.16, now + startOffset + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (phase === 'focus') {
      playTone(587.33, 0, 0.28); // D5
      playTone(880, 0.18, 0.42); // A5
    } else {
      playTone(659.25, 0, 0.35); // E5
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio errors (e.g. autoplay policy before user gesture)
  }
}

function sendBrowserNotification(title: string, body: string): void {
  try {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(title, { body });
    }
  } catch {
    // Ignore notification errors in restricted contexts
  }
}

interface PomodoroContextValue {
  phase: PomodoroPhase;
  isRunning: boolean;
  remainingSec: number;
  totalSec: number;
  completedInCycle: number;
  linkedTaskId: string | null;
  isOpen: boolean;
  isZenMode: boolean;
  settings: PomodoroSettings;
  stats: PomodoroDailyStats;
  openModal: (taskId?: string) => void;
  closeModal: () => void;
  openZenMode: (taskId?: string) => void;
  closeZenMode: () => void;
  toggleBrowserNotify: () => Promise<void>;
  start: () => void;
  pause: () => void;
  toggleRun: () => void;
  reset: () => void;
  skipPhase: () => void;
  switchPhase: (nextPhase: PomodoroPhase) => void;
  setLinkedTaskId: (taskId: string | null) => void;
  updateSettings: (patch: Partial<PomodoroSettings>) => void;
  applyPreset: (focusMin: number, shortBreakMin: number, longBreakMin: number) => void;
  finishAndLogEarly: () => Promise<void>;
}

const PomodoroContext = createContext<PomodoroContextValue | null>(null);

export function PomodoroProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, logTaskMinutes, notify } = useApp();

  const [settings, setSettings] = useState<PomodoroSettings>(loadSettings);
  const [stats, setStats] = useState<PomodoroDailyStats>(loadTodayStats);
  const [phase, setPhase] = useState<PomodoroPhase>('focus');
  const [isRunning, setIsRunning] = useState(false);
  const [remainingSec, setRemainingSec] = useState(() =>
    getPhaseDurationSec('focus', loadSettings())
  );
  const [completedInCycle, setCompletedInCycle] = useState(0);
  const [linkedTaskId, setLinkedTaskId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);

  const endTimeRef = useRef<number | null>(null);
  const completingRef = useRef(false);

  const totalSec = useMemo(() => getPhaseDurationSec(phase, settings), [phase, settings]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }, [stats]);

  // Reset running timer if user logs out
  useEffect(() => {
    if (!currentUser) {
      endTimeRef.current = null;
      setIsRunning(false);
      setIsOpen(false);
      setIsZenMode(false);
      document.title = DEFAULT_DOC_TITLE;
    }
  }, [currentUser]);

  // Sync browser tab title while running
  useEffect(() => {
    if (isRunning && currentUser) {
      document.title = `[${formatPomodoroClock(remainingSec)}] ${PHASE_LABELS[phase]} • QLCV Pro`;
    } else {
      document.title = DEFAULT_DOC_TITLE;
    }
    return () => {
      document.title = DEFAULT_DOC_TITLE;
    };
  }, [isRunning, remainingSec, phase, currentUser]);

  const handlePhaseComplete = useCallback(async () => {
    if (completingRef.current) return;
    completingRef.current = true;
    endTimeRef.current = null;
    setIsRunning(false);

    try {
      if (settings.soundEnabled) {
        playChime(phase);
      }

      if (phase === 'focus') {
        const today = toISODate(new Date());
        setStats((prev) => {
          const base =
            prev.date === today ? prev : { date: today, sessions: 0, focusMinutes: 0 };
          return {
            date: today,
            sessions: base.sessions + 1,
            focusMinutes: base.focusMinutes + settings.focusMin,
          };
        });

        const nextCycle = completedInCycle + 1;
        const nextPhase: PomodoroPhase =
          nextCycle >= settings.cyclesBeforeLongBreak ? 'longBreak' : 'shortBreak';
        setCompletedInCycle(nextPhase === 'longBreak' ? 0 : nextCycle);

        let loggedToTask = false;
        if (linkedTaskId) {
          loggedToTask = await logTaskMinutes(linkedTaskId, settings.focusMin);
        }
        if (!loggedToTask) {
          notify(
            `Hoàn thành phiên tập trung ${settings.focusMin} phút! Hãy nghỉ ngơi một chút.`,
            'success'
          );
        }
        if (settings.browserNotifyEnabled) {
          sendBrowserNotification(
            '🍅 Hoàn thành phiên tập trung!',
            `Bạn vừa tập trung ${settings.focusMin} phút. Hãy nghỉ ngơi một chút.`
          );
        }

        const nextDur = getPhaseDurationSec(nextPhase, settings);
        setPhase(nextPhase);
        setRemainingSec(nextDur);
        if (settings.autoStartNext) {
          endTimeRef.current = Date.now() + nextDur * 1000;
          setIsRunning(true);
        }
      } else {
        notify('Hết giờ nghỉ! Sẵn sàng cho phiên tập trung tiếp theo.', 'info');
        if (settings.browserNotifyEnabled) {
          sendBrowserNotification(
            '☕ Hết giờ nghỉ!',
            'Sẵn sàng quay lại phiên tập trung tiếp theo trên QLCV Pro.'
          );
        }
        const nextDur = getPhaseDurationSec('focus', settings);
        setPhase('focus');
        setRemainingSec(nextDur);
        if (settings.autoStartNext) {
          endTimeRef.current = Date.now() + nextDur * 1000;
          setIsRunning(true);
        }
      }
    } finally {
      completingRef.current = false;
    }
  }, [
    completedInCycle,
    linkedTaskId,
    logTaskMinutes,
    notify,
    phase,
    settings,
  ]);

  useEffect(() => {
    if (!isRunning) return;
    if (!endTimeRef.current) {
      endTimeRef.current = Date.now() + remainingSec * 1000;
    }

    const tick = () => {
      if (!endTimeRef.current) return;
      const diffSec = Math.ceil((endTimeRef.current - Date.now()) / 1000);
      if (diffSec <= 0) {
        setRemainingSec(0);
        void handlePhaseComplete();
      } else {
        setRemainingSec(diffSec);
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning, handlePhaseComplete, remainingSec]);

  const start = useCallback(() => {
    if (remainingSec <= 0) {
      const fresh = getPhaseDurationSec(phase, settings);
      setRemainingSec(fresh);
      endTimeRef.current = Date.now() + fresh * 1000;
    } else {
      endTimeRef.current = Date.now() + remainingSec * 1000;
    }
    setIsRunning(true);
  }, [phase, remainingSec, settings]);

  const pause = useCallback(() => {
    if (endTimeRef.current) {
      const diffSec = Math.max(0, Math.ceil((endTimeRef.current - Date.now()) / 1000));
      setRemainingSec(diffSec);
    }
    endTimeRef.current = null;
    setIsRunning(false);
  }, []);

  const toggleRun = useCallback(() => {
    if (isRunning) {
      pause();
    } else {
      start();
    }
  }, [isRunning, pause, start]);

  const reset = useCallback(() => {
    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingSec(getPhaseDurationSec(phase, settings));
  }, [phase, settings]);

  const switchPhase = useCallback(
    (nextPhase: PomodoroPhase) => {
      endTimeRef.current = null;
      setIsRunning(false);
      setPhase(nextPhase);
      setRemainingSec(getPhaseDurationSec(nextPhase, settings));
    },
    [settings]
  );

  const skipPhase = useCallback(() => {
    endTimeRef.current = null;
    setIsRunning(false);
    if (phase === 'focus') {
      const nextPhase: PomodoroPhase =
        completedInCycle + 1 >= settings.cyclesBeforeLongBreak
          ? 'longBreak'
          : 'shortBreak';
      setPhase(nextPhase);
      setRemainingSec(getPhaseDurationSec(nextPhase, settings));
    } else {
      setPhase('focus');
      setRemainingSec(getPhaseDurationSec('focus', settings));
    }
  }, [completedInCycle, phase, settings]);

  const openModal = useCallback(
    (taskId?: string) => {
      if (taskId) {
        setLinkedTaskId(taskId);
        if (!isRunning) {
          setPhase('focus');
          setRemainingSec(getPhaseDurationSec('focus', settings));
        }
      }
      setIsOpen(true);
    },
    [isRunning, settings]
  );

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const openZenMode = useCallback(
    (taskId?: string) => {
      if (taskId) {
        setLinkedTaskId(taskId);
        if (!isRunning) {
          setPhase('focus');
          setRemainingSec(getPhaseDurationSec('focus', settings));
        }
      }
      setIsOpen(false);
      setIsZenMode(true);
    },
    [isRunning, settings]
  );

  const closeZenMode = useCallback(() => {
    setIsZenMode(false);
  }, []);

  const toggleBrowserNotify = useCallback(async () => {
    if (settings.browserNotifyEnabled) {
      setSettings((prev) => ({ ...prev, browserNotifyEnabled: false }));
      notify('Đã tắt thông báo trình duyệt', 'info');
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      notify('Trình duyệt hiện tại không hỗ trợ Notification.', 'error');
      return;
    }
    let perm = Notification.permission;
    if (perm === 'default') {
      perm = await Notification.requestPermission();
    }
    if (perm !== 'granted') {
      notify(
        'Bạn chưa cấp quyền thông báo cho trang web trong cài đặt trình duyệt.',
        'error'
      );
      return;
    }
    setSettings((prev) => ({ ...prev, browserNotifyEnabled: true }));
    notify('Đã bật thông báo trình duyệt khi hết phiên Pomodoro');
  }, [notify, settings.browserNotifyEnabled]);

  const updateSettings = useCallback(
    (patch: Partial<PomodoroSettings>) => {
      setSettings((prev) => {
        const next: PomodoroSettings = {
          focusMin: clampInt(patch.focusMin ?? prev.focusMin, 1, 120, prev.focusMin),
          shortBreakMin: clampInt(
            patch.shortBreakMin ?? prev.shortBreakMin,
            1,
            30,
            prev.shortBreakMin
          ),
          longBreakMin: clampInt(
            patch.longBreakMin ?? prev.longBreakMin,
            5,
            60,
            prev.longBreakMin
          ),
          cyclesBeforeLongBreak: clampInt(
            patch.cyclesBeforeLongBreak ?? prev.cyclesBeforeLongBreak,
            2,
            8,
            prev.cyclesBeforeLongBreak
          ),
          soundEnabled: patch.soundEnabled ?? prev.soundEnabled,
          autoStartNext: patch.autoStartNext ?? prev.autoStartNext,
          browserNotifyEnabled:
            patch.browserNotifyEnabled ?? prev.browserNotifyEnabled,
        };
        if (!isRunning) {
          setRemainingSec(getPhaseDurationSec(phase, next));
        }
        return next;
      });
    },
    [isRunning, phase]
  );

  const applyPreset = useCallback(
    (focusMin: number, shortBreakMin: number, longBreakMin: number) => {
      endTimeRef.current = null;
      setIsRunning(false);
      setSettings((prev) => {
        const next: PomodoroSettings = {
          ...prev,
          focusMin: clampInt(focusMin, 1, 120, 25),
          shortBreakMin: clampInt(shortBreakMin, 1, 30, 5),
          longBreakMin: clampInt(longBreakMin, 5, 60, 15),
        };
        setRemainingSec(getPhaseDurationSec(phase, next));
        return next;
      });
    },
    [phase]
  );

  const finishAndLogEarly = useCallback(async () => {
    if (phase !== 'focus') return;
    const elapsedSec = totalSec - remainingSec;
    if (elapsedSec < 60) return;
    const addedMin = Math.max(1, Math.round(elapsedSec / 60));

    endTimeRef.current = null;
    setIsRunning(false);
    setRemainingSec(getPhaseDurationSec('focus', settings));

    const today = toISODate(new Date());
    setStats((prev) => {
      const base =
        prev.date === today ? prev : { date: today, sessions: 0, focusMinutes: 0 };
      return {
        date: today,
        sessions: base.sessions + 1,
        focusMinutes: base.focusMinutes + addedMin,
      };
    });

    let loggedToTask = false;
    if (linkedTaskId) {
      loggedToTask = await logTaskMinutes(
        linkedTaskId,
        addedMin,
        `đã tập trung Pomodoro ${addedMin} phút cho`
      );
    }
    if (!loggedToTask) {
      notify(`Đã ghi nhận ${addedMin} phút tập trung hôm nay.`, 'success');
    }
  }, [linkedTaskId, logTaskMinutes, notify, phase, remainingSec, settings, totalSec]);

  const value: PomodoroContextValue = {
    phase,
    isRunning,
    remainingSec,
    totalSec,
    completedInCycle,
    linkedTaskId,
    isOpen,
    isZenMode,
    settings,
    stats,
    openModal,
    closeModal,
    openZenMode,
    closeZenMode,
    toggleBrowserNotify,
    start,
    pause,
    toggleRun,
    reset,
    skipPhase,
    switchPhase,
    setLinkedTaskId,
    updateSettings,
    applyPreset,
    finishAndLogEarly,
  };

  return <PomodoroContext.Provider value={value}>{children}</PomodoroContext.Provider>;
}

export function usePomodoro(): PomodoroContextValue {
  const ctx = useContext(PomodoroContext);
  if (!ctx) throw new Error('usePomodoro must be used within PomodoroProvider');
  return ctx;
}
