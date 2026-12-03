import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  Code,
  Copy,
  Eye,
  Loader2,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MarkdownPreview } from './MarkdownPreview';
import {
  AICallError,
  aiAskWorkspace,
  aiDailyPlan,
  aiParseTask,
  type ParsedTaskResult,
} from '../lib/ai';
import {
  formatDateVN,
  generateId,
  PRIORITY_META,
  RECURRENCE_META,
  STATUS_META,
  toISODate,
} from '../utils/helpers';
import { canCreateTask, canUseAI, isAdmin } from '../utils/permissions';

interface AIAssistantModalProps {
  onClose: () => void;
}

type AITab = 'parse' | 'plan' | 'ask';

const PARSE_EXAMPLES = [
  'Nhắc tôi hoàn thiện báo cáo tiến độ trước ngày mai, ưu tiên cao, lặp hàng tuần',
  'Thiết kế lại trang thanh toán trong 4 giờ, hạn cuối tuần này, gồm 3 bước: phác thảo, code UI, kiểm thử',
];

const ASK_EXAMPLES = [
  'Những công việc nào đang quá hạn hoặc có nguy cơ trễ hạn?',
  'Ai đang có nhiều việc nhất trong nhóm?',
  'Tóm tắt nhanh tiến độ các dự án hiện tại',
];

export function AIAssistantModal({ onClose }: AIAssistantModalProps) {
  const { projects, members, tasks, currentUser, addTask, notify } = useApp();

  const [tab, setTab] = useState<AITab>('parse');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  // Tab 1: Parse task
  const [parsePrompt, setParsePrompt] = useState('');
  const [parsedTask, setParsedTask] = useState<ParsedTaskResult | null>(null);

  // Tab 2: Daily plan
  const [planText, setPlanText] = useState('');

  // Tab 3: Ask workspace
  const [question, setQuestion] = useState('');
  const [answerText, setAnswerText] = useState('');
  const [showRawMd, setShowRawMd] = useState(false);

  const todayISO = toISODate(new Date());

  const openTasksSummary = useMemo(() => {
    return tasks
      .filter((t) => t.status !== 'done')
      .slice(0, 60)
      .map((t) => ({
        title: t.title,
        status: STATUS_META[t.status].label,
        priority: PRIORITY_META[t.priority].label,
        dueDate: t.dueDate,
        assignee: members.find((m) => m.id === t.assigneeId)?.name ?? 'Chưa giao',
        project: projects.find((p) => p.id === t.projectId)?.name ?? '',
        estimatedHours: t.estimatedHours,
        isMit: t.pinnedTodayDate === todayISO,
      }));
  }, [tasks, members, projects, todayISO]);

  if (!canUseAI(currentUser)) return null;

  const handleAIError = (err: unknown) => {
    if (err instanceof AICallError) {
      setErrorMsg(err.message);
      setMissingKey(Boolean(err.missingKey));
    } else if (err instanceof Error) {
      setErrorMsg(err.message);
      setMissingKey(false);
    } else {
      setErrorMsg('Đã xảy ra lỗi khi gọi Trợ lý AI.');
      setMissingKey(false);
    }
  };

  const handleParseTask = async () => {
    const clean = parsePrompt.trim();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    setMissingKey(false);
    try {
      const result = await aiParseTask(clean, {
        todayISO,
        projects: projects.map((p) => ({ id: p.id, name: p.name })),
        members: members.map((m) => ({ id: m.id, name: m.name, role: m.role })),
      });
      setParsedTask(result);
    } catch (err) {
      handleAIError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateParsedTask = async () => {
    if (!parsedTask) return;
    const validProjectId =
      projects.find((p) => p.id === parsedTask.projectId)?.id ?? projects[0]?.id ?? '';
    const validAssigneeId =
      parsedTask.assigneeId && members.some((m) => m.id === parsedTask.assigneeId)
        ? parsedTask.assigneeId
        : null;

    const created = await addTask({
      title: parsedTask.title,
      description: parsedTask.description ?? '',
      status: 'todo',
      priority: parsedTask.priority ?? 'medium',
      projectId: validProjectId,
      assigneeId: validAssigneeId,
      startDate: parsedTask.startDate || todayISO,
      dueDate: parsedTask.dueDate || null,
      estimatedHours: parsedTask.estimatedHours ?? null,
      recurrence: parsedTask.recurrence ?? 'none',
      tags: Array.isArray(parsedTask.tags) ? parsedTask.tags : [],
      subtasks: Array.isArray(parsedTask.subtasks)
        ? parsedTask.subtasks.map((st) => ({
            id: generateId('sub'),
            title: st,
            completed: false,
          }))
        : [],
    });

    if (created) {
      setParsedTask(null);
      setParsePrompt('');
      onClose();
    }
  };

  const handleGenerateDailyPlan = async () => {
    setLoading(true);
    setErrorMsg(null);
    setMissingKey(false);
    try {
      const res = await aiDailyPlan({
        todayISO,
        tasksSummary: openTasksSummary,
      });
      setPlanText(res.text);
    } catch (err) {
      handleAIError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async (qOverride?: string) => {
    const clean = (qOverride ?? question).trim();
    if (!clean) return;
    if (qOverride) setQuestion(qOverride);
    setLoading(true);
    setErrorMsg(null);
    setMissingKey(false);
    try {
      const res = await aiAskWorkspace(clean, {
        todayISO,
        workspaceSummary: {
          projects: projects.map((p) => ({ id: p.id, name: p.name })),
          members: members.map((m) => ({
            id: m.id,
            name: m.name,
            role: m.role,
            accessRole: m.accessRole,
          })),
          tasks: tasks.slice(0, 120).map((t) => ({
            title: t.title,
            status: STATUS_META[t.status].label,
            priority: PRIORITY_META[t.priority].label,
            project: projects.find((p) => p.id === t.projectId)?.name ?? '',
            assignee: members.find((m) => m.id === t.assigneeId)?.name ?? 'Chưa giao',
            dueDate: t.dueDate,
            loggedMinutes: t.loggedMinutes ?? 0,
          })),
        },
      });
      setAnswerText(res.text);
    } catch (err) {
      handleAIError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      notify('Đã sao chép nội dung AI');
    } catch {
      notify('Không thể tự động sao chép', 'error');
    }
  };

  const previewProject = parsedTask
    ? projects.find((p) => p.id === parsedTask.projectId) ?? projects[0]
    : null;
  const previewAssignee =
    parsedTask && parsedTask.assigneeId
      ? members.find((m) => m.id === parsedTask.assigneeId)
      : null;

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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Trợ lý AI (Gemini)
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300">
                  <ShieldCheck className="h-3 w-3" />
                  {isAdmin(currentUser) ? 'Quản trị viên' : 'Được cấp quyền AI'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chạy bảo mật qua Supabase Edge Function • Không lộ API Key
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1.5 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
          <button
            type="button"
            onClick={() => {
              setTab('parse');
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
              tab === 'parse'
                ? 'bg-white text-violet-700 shadow-xs dark:bg-slate-900 dark:text-violet-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Tạo việc tự nhiên
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('plan');
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
              tab === 'plan'
                ? 'bg-white text-violet-700 shadow-xs dark:bg-slate-900 dark:text-violet-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <CalendarCheck className="h-3.5 w-3.5" />
            Kế hoạch hôm nay
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('ask');
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors ${
              tab === 'ask'
                ? 'bg-white text-violet-700 shadow-xs dark:bg-slate-900 dark:text-violet-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Hỏi-đáp dự án
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p>{errorMsg}</p>
                  {missingKey && (
                    <p className="mt-1.5 font-normal text-rose-600 dark:text-rose-200">
                      Hướng dẫn: Vào <strong>Supabase Dashboard</strong> → dự án{' '}
                      <code>quanlycongviec</code> → <strong>Edge Functions</strong> →{' '}
                      <strong>Secrets</strong> → thêm biến tên{' '}
                      <code>GEMINI_API_KEY</code> (lấy miễn phí tại Google AI Studio).
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 1: PARSE TASK */}
          {tab === 'parse' && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Nhập mô tả công việc bằng tiếng Việt tự nhiên:
                </label>
                <textarea
                  rows={3}
                  value={parsePrompt}
                  onChange={(e) => setParsePrompt(e.target.value)}
                  placeholder="VD: Nhắc tôi kiểm tra bảo mật hệ thống trước thứ 6, ưu tiên cao, gồm 3 bước..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">Gợi ý:</span>
                  {PARSE_EXAMPLES.map((ex, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setParsePrompt(ex)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Mẫu {idx + 1}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={loading || !parsePrompt.trim()}
                  onClick={() => void handleParseTask()}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-violet-700 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Phân tích tạo việc
                </button>
              </div>

              {parsedTask && (
                <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/50 p-4 dark:border-violet-900/50 dark:bg-violet-950/20">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
                        Xem trước công việc AI tách được
                      </span>
                      <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                        {parsedTask.title}
                      </h3>
                    </div>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                        PRIORITY_META[parsedTask.priority ?? 'medium'].badgeClass
                      }`}
                    >
                      {PRIORITY_META[parsedTask.priority ?? 'medium'].label}
                    </span>
                  </div>

                  {parsedTask.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {parsedTask.description}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    {previewProject && (
                      <span className="rounded-lg bg-white px-2 py-1 font-medium dark:bg-slate-900">
                        Dự án: {previewProject.name}
                      </span>
                    )}
                    <span className="rounded-lg bg-white px-2 py-1 font-medium dark:bg-slate-900">
                      Người làm: {previewAssignee?.name ?? 'Chưa giao'}
                    </span>
                    <span className="rounded-lg bg-white px-2 py-1 font-medium dark:bg-slate-900">
                      Hạn: {parsedTask.dueDate ? formatDateVN(parsedTask.dueDate) : 'Chưa đặt'}
                    </span>
                    {parsedTask.recurrence && parsedTask.recurrence !== 'none' && (
                      <span className="rounded-lg bg-white px-2 py-1 font-medium text-indigo-600 dark:bg-slate-900 dark:text-indigo-400">
                        {RECURRENCE_META[parsedTask.recurrence].label}
                      </span>
                    )}
                  </div>

                  {parsedTask.subtasks && parsedTask.subtasks.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Việc con ({parsedTask.subtasks.length}):
                      </span>
                      <ul className="list-inside list-disc space-y-0.5 text-xs text-slate-700 dark:text-slate-200">
                        {parsedTask.subtasks.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {canCreateTask(currentUser) && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => void handleCreateParsedTask()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Tạo công việc này ngay
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DAILY PLAN */}
          {tab === 'plan' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  AI sẽ phân tích <strong>{openTasksSummary.length}</strong> công việc đang mở
                  để đề xuất thứ tự ưu tiên & số phiên Pomodoro tối ưu cho hôm nay.
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerateDailyPlan()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Lập kế hoạch hôm nay
                </button>
              </div>

              {planText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowRawMd((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      {showRawMd ? (
                        <>
                          <Eye className="h-3 w-3" />
                          Xem đẹp
                        </>
                      ) : (
                        <>
                          <Code className="h-3 w-3" />
                          Xem .md gốc
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(planText)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Copy className="h-3 w-3" />
                      Sao chép
                    </button>
                  </div>
                  {showRawMd ? (
                    <pre className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {planText}
                    </pre>
                  ) : (
                    <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                      <MarkdownPreview content={planText} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ASK WORKSPACE */}
          {tab === 'ask' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAsk();
                    }
                  }}
                  placeholder="Hỏi AI về tiến độ dự án, việc quá hạn, phân bổ nhân sự..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  disabled={loading || !question.trim()}
                  onClick={() => void handleAsk()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Hỏi AI
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {ASK_EXAMPLES.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={loading}
                    onClick={() => void handleAsk(q)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600 hover:border-violet-300 hover:text-violet-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {answerText && (
                <div className="space-y-2">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowRawMd((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      {showRawMd ? (
                        <>
                          <Eye className="h-3 w-3" />
                          Xem đẹp
                        </>
                      ) : (
                        <>
                          <Code className="h-3 w-3" />
                          Xem .md gốc
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopy(answerText)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      <Copy className="h-3 w-3" />
                      Sao chép
                    </button>
                  </div>
                  {showRawMd ? (
                    <pre className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                      {answerText}
                    </pre>
                  ) : (
                    <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/70">
                      <MarkdownPreview content={answerText} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
