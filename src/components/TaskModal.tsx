import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  CheckSquare,
  Copy,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Repeat,
  Send,
  Sparkles,
  Square,
  Tag,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { aiBreakdownSubtasks } from '../lib/ai';
import type {
  Subtask,
  Task,
  TaskPriority,
  TaskRecurrence,
  TaskStatus,
} from '../types/task';
import {
  addDays,
  formatDuration,
  formatRelativeTime,
  formatTimerClock,
  generateId,
  PRIORITY_META,
  PRIORITY_ORDER,
  RECURRENCE_META,
  RECURRENCE_ORDER,
  STATUS_META,
  STATUS_ORDER,
  SUGGESTED_TAGS,
  toISODate,
} from '../utils/helpers';
import {
  canAssignTaskInProject,
  canComment,
  canCreateTask,
  canCreateTaskInProject,
  canDeleteTask,
  canEditTask,
  canUseAI,
} from '../utils/permissions';

interface TaskModalProps {
  task?: Task | null;
  initialStatus?: TaskStatus;
  initialPriority?: TaskPriority;
  initialStartDate?: string | null;
  initialDueDate?: string | null;
  initialProjectId?: string;
  onClose: () => void;
}

interface CustomTaskTemplate {
  id: string;
  label: string;
  priority: TaskPriority;
  estimatedHours: number | null;
  recurrence: TaskRecurrence;
  tags: string[];
  subtasks: string[];
}

const CUSTOM_TEMPLATES_KEY = 'qlcv_pro_custom_templates_v1';

function loadCustomTemplates(): CustomTaskTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_KEY);
    return raw ? (JSON.parse(raw) as CustomTaskTemplate[]) : [];
  } catch {
    return [];
  }
}

const TASK_TEMPLATES: Array<{
  label: string;
  priority: TaskPriority;
  estimatedHours: number;
  tags: string[];
  subtasks: string[];
}> = [
  {
    label: 'Họp & Chốt việc',
    priority: 'medium',
    estimatedHours: 1,
    tags: ['Họp'],
    subtasks: ['Chuẩn bị nội dung họp', 'Ghi biên bản & chốt đầu việc', 'Gửi tóm tắt cho nhóm'],
  },
  {
    label: 'Triển khai tính năng',
    priority: 'high',
    estimatedHours: 4,
    tags: ['Frontend', 'Backend'],
    subtasks: ['Phân tích yêu cầu', 'Code & xử lý edge-case', 'Kiểm thử & đẩy lên hệ thống'],
  },
  {
    label: 'Kiểm tra & Fix lỗi',
    priority: 'urgent',
    estimatedHours: 2,
    tags: ['Khẩn cấp'],
    subtasks: ['Tái hiện lỗi', 'Tìm nguyên nhân & sửa', 'Xác minh lại trên bản live'],
  },
];

export function TaskModal({
  task,
  initialStatus = 'todo',
  initialPriority = 'medium',
  initialStartDate = null,
  initialDueDate = null,
  initialProjectId,
  onClose,
}: TaskModalProps) {
  const {
    projects,
    tasks,
    members,
    currentUser,
    selectedProjectId,
    activeTimer,
    startTimer,
    stopTimer,
    addTask,
    updateTask,
    deleteTask,
    duplicateTask,
    addComment,
    taskDependencies,
    setTaskDependencies,
    notify,
  } = useApp();

  const isEditing = Boolean(task);
  const defaultProject =
    projects.find((p) => p.id === (task?.projectId ?? initialProjectId ?? selectedProjectId)) ??
    projects.find((p) => canCreateTaskInProject(currentUser, p)) ??
    projects[0];

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? initialStatus);
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? initialPriority
  );
  const [projectId, setProjectId] = useState<string>(
    task?.projectId ?? defaultProject?.id ?? ''
  );

  const selectedProjectObj = projects.find((p) => p.id === projectId) ?? null;
  const originalProjectObj = task
    ? projects.find((p) => p.id === task.projectId) ?? null
    : selectedProjectObj;

  const readOnly = task
    ? !canEditTask(currentUser, task, originalProjectObj)
    : !canCreateTaskInProject(currentUser, selectedProjectObj);
  const canDelete = Boolean(task && canDeleteTask(currentUser, task, originalProjectObj));
  const allowAssign = canAssignTaskInProject(currentUser, selectedProjectObj);
  const allowComment = canComment(currentUser);

  const [assigneeId, setAssigneeId] = useState<string>(
    task?.assigneeId ?? (!allowAssign && currentUser ? currentUser.id : '')
  );
  const [startDate, setStartDate] = useState<string>(
    task?.startDate ?? initialStartDate ?? ''
  );
  const [dueDate, setDueDate] = useState<string>(task?.dueDate ?? initialDueDate ?? '');
  const [estimatedHours, setEstimatedHours] = useState<string>(
    task?.estimatedHours != null ? String(task.estimatedHours) : ''
  );
  const [recurrence, setRecurrence] = useState<TaskRecurrence>(
    task?.recurrence ?? 'none'
  );
  const [tags, setTags] = useState<string[]>(task?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [commentText, setCommentText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [aiBreakingDown, setAiBreakingDown] = useState(false);
  const [customTemplates, setCustomTemplates] =
    useState<CustomTaskTemplate[]>(loadCustomTemplates);

  const currentBlockers = task ? taskDependencies[task.id] ?? [] : [];

  const isTimerRunning = Boolean(task && activeTimer?.taskId === task.id);

  useEffect(() => {
    if (!isTimerRunning || !activeTimer) {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - activeTimer.startedAt) / 1000)));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning, activeTimer]);

  const completedSubtasks = subtasks.filter((s) => s.completed).length;

  const handleAddSubtask = () => {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      { id: generateId('sub'), title: trimmed, completed: false },
    ]);
    setNewSubtaskTitle('');
  };

  const handleToggleSubtask = (subId: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subId ? { ...s, completed: !s.completed } : s))
    );
  };

  const handleRemoveSubtask = (subId: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== subId));
  };

  const handleAIBreakdown = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle || aiBreakingDown) return;
    setAiBreakingDown(true);
    try {
      const res = await aiBreakdownSubtasks({
        title: cleanTitle,
        description: description.trim(),
        projectName: selectedProjectObj?.name,
      });
      if (Array.isArray(res.subtasks) && res.subtasks.length > 0) {
        setSubtasks((prev) => [
          ...prev,
          ...res.subtasks.map((st) => ({
            id: generateId('sub'),
            title: st,
            completed: false,
          })),
        ]);
      }
      if (!estimatedHours && res.estimatedHours) {
        setEstimatedHours(String(res.estimatedHours));
      }
      notify(`AI đã tạo ${res.subtasks.length} bước thực hiện`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gọi AI.';
      notify(msg, 'error');
    } finally {
      setAiBreakingDown(false);
    }
  };

  const handleAddTag = (rawTag: string) => {
    const clean = rawTag.trim().replace(/^#/, '');
    if (!clean || tags.includes(clean)) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const parsedHours = estimatedHours.trim() === '' ? null : Number(estimatedHours);

    const payload = {
      title: trimmedTitle,
      description: description.trim(),
      status,
      priority,
      projectId: projectId || projects[0]?.id || '',
      assigneeId: assigneeId || null,
      startDate: startDate || null,
      dueDate: dueDate || null,
      estimatedHours:
        parsedHours !== null && !Number.isNaN(parsedHours) ? parsedHours : null,
      recurrence,
      tags,
      subtasks,
    };

    if (task) {
      updateTask(task.id, payload);
    } else {
      addTask(payload);
    }
    onClose();
  };

  const handleSendComment = () => {
    if (!task) return;
    const trimmed = commentText.trim();
    if (!trimmed) return;
    addComment(task.id, trimmed);
    setCommentText('');
  };

  const handleSaveAsTemplate = () => {
    const cleanLabel = title.trim();
    if (!cleanLabel) {
      notify('Vui lòng nhập tiêu đề công việc trước khi lưu mẫu', 'info');
      return;
    }
    const parsedHrs = estimatedHours.trim() === '' ? null : Number(estimatedHours);
    const nextTpl: CustomTaskTemplate = {
      id: generateId('tpl'),
      label: cleanLabel,
      priority,
      estimatedHours:
        parsedHrs !== null && !Number.isNaN(parsedHrs) ? parsedHrs : null,
      recurrence,
      tags,
      subtasks: subtasks.map((s) => s.title),
    };
    const nextList = [nextTpl, ...customTemplates.filter((t) => t.label !== cleanLabel)].slice(0, 12);
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore storage errors
    }
    notify(`Đã lưu "${cleanLabel}" thành mẫu công việc`);
  };

  const handleDeleteCustomTemplate = (tplId: string) => {
    const nextList = customTemplates.filter((t) => t.id !== tplId);
    setCustomTemplates(nextList);
    try {
      localStorage.setItem(CUSTOM_TEMPLATES_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore
    }
  };

  const handleDelete = () => {
    if (!task) return;
    deleteTask(task.id);
    onClose();
  };

  const liveTaskComments = task?.comments ?? [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${STATUS_META[status].dotColor}`}
            />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isEditing ? 'Chi tiết công việc' : 'Tạo công việc mới'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {!readOnly && (
              <button
                type="button"
                onClick={handleSaveAsTemplate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Lưu cấu hình & checklist hiện tại thành mẫu dùng lại"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lưu thành mẫu</span>
              </button>
            )}
            {isEditing && task && canCreateTask(currentUser) && (
              <button
                type="button"
                onClick={() => {
                  duplicateTask(task.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                title="Nhân bản công việc này"
              >
                <Copy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Nhân bản</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5">
            {readOnly && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  Bạn chỉ có thể thao tác trên nhiệm vụ được giao cho mình. Chỉ Quản trị viên hoặc Chủ dự án mới chỉnh sửa được công việc của người khác.
                </span>
              </div>
            )}
            {!isEditing && !readOnly && (
              <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/40">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Mẫu nhanh:
                </span>
                {TASK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      if (!title.trim()) setTitle(tpl.label);
                      setPriority(tpl.priority);
                      setEstimatedHours(String(tpl.estimatedHours));
                      setTags((prev) => Array.from(new Set([...prev, ...tpl.tags])));
                      setSubtasks(
                        tpl.subtasks.map((st) => ({
                          id: generateId('sub'),
                          title: st,
                          completed: false,
                        }))
                      );
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    + {tpl.label}
                  </button>
                ))}
                {customTemplates.map((tpl) => (
                  <span
                    key={tpl.id}
                    className="inline-flex items-center overflow-hidden rounded-lg border border-indigo-200 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/50"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!title.trim()) setTitle(tpl.label);
                        setPriority(tpl.priority);
                        setEstimatedHours(
                          tpl.estimatedHours != null ? String(tpl.estimatedHours) : ''
                        );
                        setRecurrence(tpl.recurrence ?? 'none');
                        setTags((prev) => Array.from(new Set([...prev, ...tpl.tags])));
                        setSubtasks(
                          tpl.subtasks.map((st) => ({
                            id: generateId('sub'),
                            title: st,
                            completed: false,
                          }))
                        );
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900/50"
                    >
                      ★ {tpl.label}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomTemplate(tpl.id)}
                      className="px-1.5 py-1 text-[11px] text-indigo-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/60"
                      title="Xóa mẫu này"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <fieldset disabled={readOnly} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Left 2 columns: Title, Description, Subtasks, Comments */}
              <div className="space-y-5 lg:col-span-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Tiêu đề công việc *
                  </label>
                  <input
                    type="text"
                    required
                    autoFocus={!isEditing}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Nhập tên công việc cần thực hiện..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Mô tả chi tiết
                  </label>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Thêm ngữ cảnh, yêu cầu đầu ra hoặc ghi chú..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Subtasks */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <CheckSquare className="h-4 w-4 text-indigo-500" />
                      <span>Danh sách việc con (Subtasks)</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {canUseAI(currentUser) && !readOnly && (
                        <button
                          type="button"
                          disabled={!title.trim() || aiBreakingDown}
                          onClick={() => void handleAIBreakdown()}
                          className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100 disabled:opacity-50 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300"
                          title="Dùng Gemini AI chia nhỏ công việc thành các bước"
                        >
                          {aiBreakingDown ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Sparkles className="h-3 w-3" />
                          )}
                          AI chia việc con
                        </button>
                      )}
                      {subtasks.length > 0 && (
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {completedSubtasks}/{subtasks.length} hoàn thành
                        </span>
                      )}
                    </div>
                  </div>

                  {subtasks.length > 0 && (
                    <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                        style={{
                          width: `${Math.round((completedSubtasks / subtasks.length) * 100)}%`,
                        }}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    {subtasks.map((sub) => (
                      <div
                        key={sub.id}
                        className="group flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-sm shadow-2xs dark:bg-slate-900"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleSubtask(sub.id)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          {sub.completed ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-emerald-500" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-400" />
                          )}
                          <span
                            className={`truncate ${
                              sub.completed
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {sub.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveSubtask(sub.id)}
                          className="rounded p-1 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-rose-500"
                          aria-label="Xóa việc con"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSubtask();
                        }
                      }}
                      placeholder="Thêm bước thực hiện mới..."
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubtask}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Thêm
                    </button>
                  </div>
                </div>

                {/* Comments (Edit mode only) */}
                {isEditing && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                      <MessageSquare className="h-4 w-4 text-indigo-500" />
                      <span>Bình luận ({liveTaskComments.length})</span>
                    </div>

                    {liveTaskComments.length > 0 && (
                      <div className="mb-3 space-y-2.5">
                        {liveTaskComments.map((c) => {
                          const author = members.find((m) => m.id === c.authorId);
                          return (
                            <div
                              key={c.id}
                              className="rounded-lg bg-white p-3 text-sm shadow-2xs dark:bg-slate-900"
                            >
                              <div className="mb-1 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white"
                                    style={{ backgroundColor: author?.color ?? '#64748b' }}
                                  >
                                    {author?.initials ?? 'U'}
                                  </span>
                                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                    {author?.name ?? 'Thành viên'}
                                  </span>
                                </div>
                                <span className="text-[11px] text-slate-400">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                              </div>
                              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                {c.content}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {allowComment && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleSendComment();
                            }
                          }}
                          placeholder="Viết bình luận hoặc cập nhật tiến độ..."
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={handleSendComment}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Gửi
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right column: Metadata */}
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Dự án
                  </label>
                  <select
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {(isEditing
                      ? projects
                      : projects.filter((p) => canCreateTaskInProject(currentUser, p))
                    ).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Trạng thái
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Mức độ ưu tiên
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {PRIORITY_ORDER.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_META[p].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Người thực hiện
                  </label>
                  <select
                    value={allowAssign ? assigneeId : currentUser?.id ?? assigneeId}
                    disabled={!allowAssign}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none disabled:opacity-70 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {allowAssign && <option value="">Chưa giao</option>}
                    {(allowAssign
                      ? members.filter(
                          (m) =>
                            !selectedProjectObj ||
                            selectedProjectObj.memberIds.includes(m.id) ||
                            m.id === assigneeId
                        )
                      : members.filter((m) => m.id === (currentUser?.id ?? assigneeId))
                    ).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.role})
                      </option>
                    ))}
                  </select>
                  {!allowAssign && !readOnly && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      Chỉ Quản trị viên hoặc Chủ dự án mới giao việc cho người khác.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Ngày bắt đầu
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setStartDate(val);
                        if (val && dueDate && val > dueDate) {
                          setDueDate(val);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Hạn chót
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDueDate(val);
                        if (val && startDate && val < startDate) {
                          setStartDate(val);
                        }
                      }}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-medium text-slate-400">Đặt nhanh:</span>
                    {(
                      [
                        { offset: 0, label: 'Hôm nay' },
                        { offset: 1, label: 'Ngày mai' },
                        { offset: 3, label: '+3 ngày' },
                        { offset: 7, label: 'Tuần sau' },
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.offset}
                        type="button"
                        onClick={() => {
                          const today = toISODate(new Date());
                          const target = toISODate(addDays(new Date(), preset.offset));
                          setStartDate(today);
                          setDueDate(target);
                        }}
                        className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Ước tính (giờ)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={estimatedHours}
                    onChange={(e) => setEstimatedHours(e.target.value)}
                    placeholder="VD: 4"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <Repeat className="h-3.5 w-3.5 text-indigo-500" />
                    Lặp lại định kỳ
                  </label>
                  <select
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {RECURRENCE_ORDER.map((r) => (
                      <option key={r} value={r}>
                        {RECURRENCE_META[r].label}
                      </option>
                    ))}
                  </select>
                  {recurrence !== 'none' && (
                    <p className="mt-1 text-[10px] text-indigo-600 dark:text-indigo-400">
                      Khi đánh dấu Hoàn thành, hệ thống tự tạo công việc cho kỳ tiếp theo.
                    </p>
                  )}
                </div>

                {/* Task Dependencies (Edit mode) */}
                {isEditing && task && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                    <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <Link2 className="h-3.5 w-3.5 text-amber-500" />
                      Chờ việc tiền đề ({currentBlockers.length})
                    </label>
                    {currentBlockers.length > 0 && (
                      <div className="space-y-1">
                        {currentBlockers.map((bid) => {
                          const blocker = tasks.find((t) => t.id === bid);
                          if (!blocker) return null;
                          const done = blocker.status === 'done';
                          return (
                            <div
                              key={bid}
                              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1 text-[11px] dark:bg-slate-800"
                            >
                              <span
                                className={`truncate font-medium ${
                                  done
                                    ? 'text-emerald-600 line-through dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {done ? '✓ ' : '⏳ '}
                                {blocker.title}
                              </span>
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setTaskDependencies(
                                      task.id,
                                      currentBlockers.filter((id) => id !== bid)
                                    )
                                  }
                                  className="text-slate-400 hover:text-rose-500"
                                  title="Bỏ phụ thuộc"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {!readOnly && (
                      <select
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          setTaskDependencies(task.id, [
                            ...currentBlockers,
                            e.target.value,
                          ]);
                        }}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        <option value="">+ Thêm việc cần hoàn thành trước...</option>
                        {tasks
                          .filter(
                            (t) =>
                              t.id !== task.id &&
                              !currentBlockers.includes(t.id)
                          )
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.status === 'done' ? '✓ ' : ''}
                              {t.title}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                )}

                {/* Time Tracker */}
                {isEditing && task && (
                  <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                        <Timer className="h-3.5 w-3.5 text-indigo-500" />
                        Thời gian làm
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatDuration(task.loggedMinutes ?? 0)}
                        {task.estimatedHours ? ` / ${task.estimatedHours}g` : ''}
                      </span>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          isTimerRunning ? stopTimer() : startTimer(task.id)
                        }
                        className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                          isTimerRunning
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {isTimerRunning ? (
                          <>
                            <Pause className="h-3.5 w-3.5" />
                            <span>Dừng ({formatTimerClock(elapsedSec)})</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-3.5 w-3.5" />
                            <span>Bắt đầu bấm giờ</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Tags */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <Tag className="h-3.5 w-3.5" />
                    Nhãn (Tags)
                  </label>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="hover:text-rose-500"
                          aria-label={`Xóa nhãn ${tag}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddTag(tagInput);
                        }
                      }}
                      placeholder="Thêm nhãn..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddTag(tagInput)}
                      className="rounded-lg bg-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-200"
                    >
                      +
                    </button>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {SUGGESTED_TAGS.filter((t) => !tags.includes(t))
                      .slice(0, 5)
                      .map((suggested) => (
                        <button
                          key={suggested}
                          type="button"
                          onClick={() => handleAddTag(suggested)}
                          className="rounded border border-dashed border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-500 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-400"
                        >
                          +{suggested}
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            </fieldset>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/80 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            {canDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    Xác nhận xóa?
                  </span>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Xóa ngay
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Xóa công việc
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Đóng
              </button>
              {!readOnly && (
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
                >
                  {isEditing ? 'Lưu thay đổi' : 'Tạo công việc'}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
