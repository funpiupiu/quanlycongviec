import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, Clock, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Task } from '../types/task';
import { formatDateVN, formatRelativeTime, isDueSoon, isOverdue } from '../utils/helpers';

interface NotificationCenterProps {
  onSelectTask: (task: Task) => void;
}

interface NotificationItem {
  id: string;
  kind: 'overdue' | 'due_soon' | 'activity';
  title: string;
  detail: string;
  task?: Task;
}

export function NotificationCenter({ onSelectTask }: NotificationCenterProps) {
  const {
    tasks,
    members,
    activities,
    currentUser,
    readNotificationIds,
    markNotificationsRead,
  } = useApp();
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const notifications = useMemo<NotificationItem[]>(() => {
    const list: NotificationItem[] = [];
    const isAdminOrMgr =
      currentUser?.accessRole === 'admin' || currentUser?.accessRole === 'manager';

    // Overdue tasks
    tasks
      .filter((t) => isOverdue(t.dueDate, t.status))
      .filter((t) => isAdminOrMgr || t.assigneeId === currentUser?.id)
      .slice(0, 5)
      .forEach((t) => {
        list.push({
          id: `notif_overdue_${t.id}_${t.dueDate}`,
          kind: 'overdue',
          title: `Quá hạn: ${t.title}`,
          detail: `Hạn chót: ${formatDateVN(t.dueDate)}`,
          task: t,
        });
      });

    // Due soon tasks
    tasks
      .filter((t) => isDueSoon(t.dueDate, t.status))
      .filter((t) => isAdminOrMgr || t.assigneeId === currentUser?.id)
      .slice(0, 4)
      .forEach((t) => {
        list.push({
          id: `notif_soon_${t.id}_${t.dueDate}`,
          kind: 'due_soon',
          title: `Sắp đến hạn: ${t.title}`,
          detail: `Hạn chót: ${formatDateVN(t.dueDate)}`,
          task: t,
        });
      });

    // Recent activities by others
    activities
      .filter((a) => a.actorId !== currentUser?.id)
      .slice(0, 4)
      .forEach((a) => {
        const actor = members.find((m) => m.id === a.actorId);
        list.push({
          id: `notif_act_${a.id}`,
          kind: 'activity',
          title: `${actor?.name ?? 'Thành viên'} ${a.action}`,
          detail: `"${a.targetTitle}" • ${formatRelativeTime(a.timestamp)}`,
        });
      });

    return list;
  }, [tasks, activities, members, currentUser]);

  const readSet = useMemo(() => new Set(readNotificationIds), [readNotificationIds]);
  const unreadCount = notifications.filter((n) => !readSet.has(n.id)).length;

  const handleMarkAllRead = () => {
    markNotificationsRead(notifications.map((n) => n.id));
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="relative rounded-xl border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        title="Thông báo"
        aria-label="Thông báo"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96 dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Thông báo ({unreadCount} mới)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Đánh dấu đã đọc
              </button>
            )}
          </div>

          <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
            {notifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Không có thông báo mới.
              </div>
            ) : (
              notifications.map((n) => {
                const isRead = readSet.has(n.id);
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markNotificationsRead([n.id]);
                      if (n.task) {
                        setOpen(false);
                        onSelectTask(n.task);
                      }
                    }}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                      isRead ? 'opacity-65' : 'bg-indigo-50/25 dark:bg-indigo-950/15'
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {n.kind === 'overdue' ? (
                        <AlertTriangle className="h-4 w-4 text-rose-500" />
                      ) : n.kind === 'due_soon' ? (
                        <Clock className="h-4 w-4 text-amber-500" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-indigo-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {n.title}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {n.detail}
                      </div>
                    </div>
                    {!isRead && (
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
