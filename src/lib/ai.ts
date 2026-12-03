import { supabase } from './supabase';
import type { TaskPriority, TaskRecurrence } from '../types/task';

export interface ParsedTaskResult {
  title: string;
  description: string;
  priority: TaskPriority;
  projectId: string;
  assigneeId: string | null;
  startDate: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  recurrence: TaskRecurrence;
  tags: string[];
  subtasks: string[];
}

export interface BreakdownSubtasksResult {
  subtasks: string[];
  estimatedHours: number | null;
}

export class AICallError extends Error {
  missingKey?: boolean;

  constructor(message: string, missingKey?: boolean) {
    super(message);
    this.name = 'AICallError';
    this.missingKey = missingKey;
  }
}

async function invokeAI<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<{
    data?: T;
    error?: string;
    missingKey?: boolean;
  }>('ai-assistant', { body });

  if (error) {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const parsed = (await ctx.json()) as { error?: string; missingKey?: boolean };
        if (parsed?.error) {
          throw new AICallError(parsed.error, parsed.missingKey);
        }
      } catch (inner) {
        if (inner instanceof AICallError) throw inner;
      }
    }
    throw new AICallError(error.message || 'Không thể kết nối máy chủ AI.');
  }

  if (data?.error) {
    throw new AICallError(data.error, data.missingKey);
  }
  if (!data || data.data === undefined) {
    throw new AICallError('Máy chủ AI không trả về dữ liệu.');
  }

  return data.data;
}

export async function aiParseTask(
  prompt: string,
  context: {
    todayISO: string;
    projects: Array<{ id: string; name: string }>;
    members: Array<{ id: string; name: string; role: string }>;
  }
): Promise<ParsedTaskResult> {
  return invokeAI<ParsedTaskResult>({
    action: 'parse_task',
    prompt,
    todayISO: context.todayISO,
    projects: context.projects,
    members: context.members,
  });
}

export async function aiBreakdownSubtasks(input: {
  title: string;
  description: string;
  projectName?: string;
}): Promise<BreakdownSubtasksResult> {
  return invokeAI<BreakdownSubtasksResult>({
    action: 'breakdown_subtasks',
    title: input.title,
    description: input.description,
    projectName: input.projectName ?? '',
  });
}

export async function aiDailyPlan(context: {
  todayISO: string;
  tasksSummary: Array<{
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    assignee: string;
    project: string;
    estimatedHours: number | null;
    isMit: boolean;
  }>;
}): Promise<{ text: string }> {
  return invokeAI<{ text: string }>({
    action: 'daily_plan',
    todayISO: context.todayISO,
    tasksSummary: context.tasksSummary,
  });
}

export async function aiSummarizeReport(rawReport: string): Promise<{ text: string }> {
  return invokeAI<{ text: string }>({
    action: 'summarize_report',
    rawReport,
  });
}

export async function aiAskWorkspace(
  question: string,
  context: {
    todayISO: string;
    workspaceSummary: {
      projects: Array<{ id: string; name: string }>;
      members: Array<{ id: string; name: string; role: string; accessRole: string }>;
      tasks: Array<{
        title: string;
        status: string;
        priority: string;
        project: string;
        assignee: string;
        dueDate: string | null;
        loggedMinutes: number;
      }>;
    };
  }
): Promise<{ text: string }> {
  return invokeAI<{ text: string }>({
    action: 'ask_workspace',
    question,
    todayISO: context.todayISO,
    workspaceSummary: context.workspaceSummary,
  });
}
