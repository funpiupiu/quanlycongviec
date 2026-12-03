import { useMemo, useState } from 'react';
import { Code, Copy, Eye, FileText, Loader2, Printer, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { aiSummarizeReport } from '../lib/ai';
import { MarkdownPreview } from './MarkdownPreview';
import {
  addDays,
  formatDateVN,
  formatDuration,
  isOverdue,
  toISODate,
} from '../utils/helpers';
import { canUseAI } from '../utils/permissions';

interface QuickReportModalProps {
  onClose: () => void;
}

type ReportRange = 'today' | 'week' | 'all';
type ReportScope = 'mine' | 'team';

export function QuickReportModal({ onClose }: QuickReportModalProps) {
  const {
    tasks,
    projects,
    members,
    currentUser,
    selectedProjectId,
    notify,
  } = useApp();

  const [range, setRange] = useState<ReportRange>('today');
  const [scope, setScope] = useState<ReportScope>('team');
  const [projectId, setProjectId] = useState<string>(selectedProjectId ?? 'all');
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showRawMd, setShowRawMd] = useState(false);

  const todayISO = toISODate(new Date());
  const weekEndISO = toISODate(addDays(new Date(), 7));

  const reportTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (projectId !== 'all' && t.projectId !== projectId) return false;
      if (scope === 'mine' && currentUser) {
        if (t.assigneeId !== currentUser.id && t.createdById !== currentUser.id) {
          return false;
        }
      }
      if (range === 'today') {
        const updatedToday = t.updatedAt.slice(0, 10) === todayISO;
        return (
          t.dueDate === todayISO ||
          isOverdue(t.dueDate, t.status) ||
          (t.status === 'done' && updatedToday) ||
          t.status === 'in_progress'
        );
      }
      if (range === 'week') {
        return (
          isOverdue(t.dueDate, t.status) ||
          t.status === 'in_progress' ||
          (t.dueDate !== null && t.dueDate <= weekEndISO)
        );
      }
      return true;
    });
  }, [tasks, projectId, scope, currentUser, range, todayISO, weekEndISO]);

  const doneList = reportTasks.filter((t) => t.status === 'done');
  const inProgressList = reportTasks.filter((t) => t.status === 'in_progress');
  const reviewList = reportTasks.filter((t) => t.status === 'review');
  const todoList = reportTasks.filter((t) => t.status === 'todo');
  const overdueList = reportTasks.filter((t) => isOverdue(t.dueDate, t.status));
  const totalLogged = reportTasks.reduce((s, t) => s + (t.loggedMinutes ?? 0), 0);

  const reportText = useMemo(() => {
    const projectLabel =
      projectId === 'all'
        ? 'Tất cả dự án'
        : projects.find((p) => p.id === projectId)?.name ?? 'Dự án';
    const rangeLabel =
      range === 'today' ? 'Hôm nay' : range === 'week' ? '7 ngày tới' : 'Toàn bộ';
    const scopeLabel = scope === 'mine' ? 'Cá nhân' : 'Toàn nhóm';

    const formatLine = (t: (typeof reportTasks)[number]) => {
      const assignee = members.find((m) => m.id === t.assigneeId)?.name ?? 'Chưa giao';
      const due = t.dueDate ? ` | Hạn: ${formatDateVN(t.dueDate)}` : '';
      return `- ${t.title} (${assignee}${due})`;
    };

    const lines: string[] = [
      `📊 BÁO CÁO TIẾN ĐỘ CÔNG VIỆC (${formatDateVN(todayISO)})`,
      `• Dự án: ${projectLabel} | Phạm vi: ${scopeLabel} | Mốc: ${rangeLabel}`,
      `• Người lập: ${currentUser?.name ?? 'Thành viên'}`,
      `• Tổng quan: ${doneList.length} xong | ${inProgressList.length} đang làm | ${overdueList.length} quá hạn | Tổng giờ: ${formatDuration(totalLogged)}`,
      '',
    ];

    if (doneList.length > 0) {
      lines.push(`✅ ĐÃ HOÀN THÀNH (${doneList.length}):`);
      doneList.forEach((t) => lines.push(formatLine(t)));
      lines.push('');
    }
    if (inProgressList.length > 0) {
      lines.push(`🔄 ĐANG THỰC HIỆN (${inProgressList.length}):`);
      inProgressList.forEach((t) => lines.push(formatLine(t)));
      lines.push('');
    }
    if (reviewList.length > 0) {
      lines.push(`👀 CHỜ DUYỆT (${reviewList.length}):`);
      reviewList.forEach((t) => lines.push(formatLine(t)));
      lines.push('');
    }
    if (todoList.length > 0) {
      lines.push(`📋 CẦN LÀM (${todoList.length}):`);
      todoList.forEach((t) => lines.push(formatLine(t)));
      lines.push('');
    }
    if (overdueList.length > 0) {
      lines.push(`⚠️ QUÁ HẠN CẦN LƯU Ý (${overdueList.length}):`);
      overdueList.forEach((t) => lines.push(formatLine(t)));
    }

    return lines.join('\n').trim();
  }, [
    projectId,
    projects,
    range,
    scope,
    todayISO,
    currentUser,
    doneList,
    inProgressList,
    reviewList,
    todoList,
    overdueList,
    totalLogged,
    members,
  ]);

  const displayedReport = aiSummary ?? reportText;

  const handleSummarizeAI = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    try {
      const res = await aiSummarizeReport(reportText);
      setAiSummary(res.text);
      notify('AI đã tóm tắt báo cáo chuyên nghiệp');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gọi AI.';
      notify(msg, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayedReport);
      notify('Đã sao chép báo cáo! Bạn có thể dán ngay vào Zalo hoặc Email.');
    } catch {
      notify('Không thể tự động sao chép, hãy bôi đen và Ctrl+C.', 'info');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-indigo-500" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Báo cáo tiến độ nhanh
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3 text-xs dark:border-slate-800 dark:bg-slate-800/40">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as ReportRange)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="today">Mốc: Hôm nay</option>
            <option value="week">Mốc: 7 ngày tới</option>
            <option value="all">Mốc: Tất cả</option>
          </select>

          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as ReportScope)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="team">Phạm vi: Toàn nhóm</option>
            <option value="mine">Phạm vi: Chỉ của tôi</option>
          </select>

          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">Tất cả dự án</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {canUseAI(currentUser) && (
            <div className="ml-auto flex items-center gap-1.5">
              {aiSummary && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowRawMd((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {showRawMd ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Xem đẹp
                      </>
                    ) : (
                      <>
                        <Code className="h-3.5 w-3.5" />
                        Xem .md gốc
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiSummary(null)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    Xem bản gốc
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleSummarizeAI()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
              >
                {aiLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI tóm tắt chuyên nghiệp
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="grid grid-cols-4 gap-2.5 text-center">
            <div className="rounded-xl bg-emerald-50 p-2.5 dark:bg-emerald-950/40">
              <div className="text-lg font-bold text-emerald-700 dark:text-emerald-300">
                {doneList.length}
              </div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                Hoàn thành
              </div>
            </div>
            <div className="rounded-xl bg-blue-50 p-2.5 dark:bg-blue-950/40">
              <div className="text-lg font-bold text-blue-700 dark:text-blue-300">
                {inProgressList.length}
              </div>
              <div className="text-[11px] text-blue-600 dark:text-blue-400">
                Đang làm
              </div>
            </div>
            <div className="rounded-xl bg-rose-50 p-2.5 dark:bg-rose-950/40">
              <div className="text-lg font-bold text-rose-700 dark:text-rose-300">
                {overdueList.length}
              </div>
              <div className="text-[11px] text-rose-600 dark:text-rose-400">
                Quá hạn
              </div>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800">
              <div className="text-lg font-bold text-slate-800 dark:text-slate-100">
                {formatDuration(totalLogged)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Đã làm
              </div>
            </div>
          </div>

          {aiSummary && !showRawMd ? (
            <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
              <MarkdownPreview content={aiSummary} />
            </div>
          ) : (
            <pre className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-sans text-xs leading-relaxed whitespace-pre-wrap text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
              {displayedReport}
            </pre>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" />
            In / Lưu PDF
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Copy className="h-3.5 w-3.5" />
              Sao chép gửi Zalo / Chat
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
