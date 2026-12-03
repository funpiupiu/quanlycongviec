import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getSupabaseAnonOrPublishableKey(): string {
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  if (anon) return anon;
  const pubRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (pubRaw) {
    try {
      const parsed = JSON.parse(pubRaw) as Record<string, string>;
      const envName = parsed.default;
      if (envName && Deno.env.get(envName)) {
        return Deno.env.get(envName) ?? "";
      }
    } catch {
      // ignore
    }
  }
  return "";
}

function extractInteractionText(data: Record<string, unknown>): string {
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i] as Record<string, unknown>;
    if (step?.type === "model_output" && Array.isArray(step.content)) {
      const texts = (step.content as Array<Record<string, unknown>>)
        .filter((p) => p?.type === "text" && typeof p.text === "string")
        .map((p) => p.text as string);
      if (texts.length > 0) return texts.join("");
    }
  }
  const outputs = Array.isArray(data.outputs) ? data.outputs : [];
  const outTexts = (outputs as Array<Record<string, unknown>>)
    .filter((o) => o?.type === "text" && typeof o.text === "string")
    .map((o) => o.text as string);
  return outTexts.join("");
}

async function callGeminiInteraction(opts: {
  apiKey: string;
  systemInstruction: string;
  input: string;
  responseFormat?: Record<string, unknown>;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const models = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];

  for (let idx = 0; idx < models.length; idx++) {
    const model = models[idx];
    const payload: Record<string, unknown> = {
      model,
      input: opts.input,
      system_instruction: opts.systemInstruction,
      store: false,
    };
    if (opts.responseFormat) {
      payload.response_format = opts.responseFormat;
    }

    const res = await fetch(
      "https://generativelanguage.googleapis.com/v1/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": opts.apiKey,
        },
        body: JSON.stringify(payload),
      }
    );

    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>;
      const text = extractInteractionText(data);
      return { ok: true, text };
    }

    const errText = await res.text();
    if ((res.status === 404 || res.status === 503) && idx < models.length - 1) {
      continue;
    }
    return {
      ok: false,
      status: res.status,
      error: `Gemini API lỗi (${res.status}): ${errText.slice(0, 300)}`,
    };
  }

  return { ok: false, status: 500, error: "Không thể gọi Gemini API." };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Chỉ hỗ trợ phương thức POST." }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Thiếu token xác thực." }, 401);
    }
    const token = authHeader.replace("Bearer ", "").trim();
    if (!token) {
      return jsonResponse({ error: "Token xác thực không hợp lệ." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = getSupabaseAnonOrPublishableKey();
    const supabaseClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authErr,
    } = await supabaseClient.auth.getUser(token);
    if (authErr || !user) {
      return jsonResponse({ error: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn." }, 401);
    }

    const { data: profile, error: profErr } = await supabaseClient
      .from("profiles")
      .select("access_role, can_use_ai")
      .eq("id", user.id)
      .single();

    if (profErr || !profile || (profile.access_role !== "admin" && !profile.can_use_ai)) {
      return jsonResponse(
        { error: "Bạn chưa được Quản trị viên cấp quyền sử dụng Trợ lý AI." },
        403
      );
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) {
      return jsonResponse(
        {
          error: "Chưa cấu hình GEMINI_API_KEY trong Supabase Edge Function Secrets.",
          missingKey: true,
        },
        503
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "parse_task") {
      const prompt = String(body.prompt ?? "").trim();
      if (!prompt) {
        return jsonResponse({ error: "Vui lòng nhập mô tả công việc." }, 400);
      }
      const todayISO = String(body.todayISO ?? new Date().toISOString().slice(0, 10));
      const projects = Array.isArray(body.projects) ? body.projects : [];
      const members = Array.isArray(body.members) ? body.members : [];

      const systemInstruction =
        "Bạn là trợ lý quản lý công việc cho ứng dụng tiếng Việt QLCV Pro. " +
        "Hãy phân tích câu mô tả tự nhiên của người dùng và trả về JSON đúng schema để tạo công việc mới. " +
        "Luôn dùng tiếng Việt tự nhiên, ngắn gọn, chính xác ngày YYYY-MM-DD dựa trên ngày hiện tại.";

      const input = `Ngày hôm nay: ${todayISO}
Danh sách dự án (id | name): ${JSON.stringify(projects)}
Danh sách thành viên (id | name | role): ${JSON.stringify(members)}
Câu yêu cầu: "${prompt}"

Quy tắc:
- Chọn projectId khớp nhất từ danh sách dự án (nếu không rõ, chọn dự án đầu tiên hoặc rỗng).
- Chọn assigneeId khớp tên thành viên nếu có nhắc đến, nếu không để null.
- priority chỉ nhận một trong: "urgent", "high", "medium", "low". Mặc định "medium".
- recurrence chỉ nhận một trong: "none", "daily", "weekly", "monthly". Mặc định "none".
- startDate và dueDate định dạng YYYY-MM-DD (hoặc null nếu không nhắc ngày).
- subtasks: tối đa 5 bước ngắn gọn nếu công việc có nhiều ý, ngược lại để mảng rỗng [].`;

      const responseFormat = {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            priority: { type: "string", enum: ["urgent", "high", "medium", "low"] },
            projectId: { type: "string" },
            assigneeId: { type: ["string", "null"] },
            startDate: { type: ["string", "null"] },
            dueDate: { type: ["string", "null"] },
            estimatedHours: { type: ["number", "null"] },
            recurrence: {
              type: "string",
              enum: ["none", "daily", "weekly", "monthly"],
            },
            tags: { type: "array", items: { type: "string" } },
            subtasks: { type: "array", items: { type: "string" } },
          },
          required: [
            "title",
            "description",
            "priority",
            "projectId",
            "assigneeId",
            "startDate",
            "dueDate",
            "estimatedHours",
            "recurrence",
            "tags",
            "subtasks",
          ],
        },
      };

      const result = await callGeminiInteraction({
        apiKey: geminiKey,
        systemInstruction,
        input,
        responseFormat,
      });
      if (!result.ok) return jsonResponse({ error: result.error }, result.status);
      return jsonResponse({ data: JSON.parse(result.text) });
    }

    if (action === "breakdown_subtasks") {
      const title = String(body.title ?? "").trim();
      const description = String(body.description ?? "").trim();
      const projectName = String(body.projectName ?? "").trim();
      if (!title) {
        return jsonResponse({ error: "Cần có tiêu đề công việc để AI chia nhỏ." }, 400);
      }

      const systemInstruction =
        "Bạn là chuyên gia quản lý dự án. Hãy chia nhỏ một công việc thành 4 đến 6 bước thực hiện (subtasks) cụ thể, rõ ràng bằng tiếng Việt và ước tính tổng số giờ thực hiện hợp lý.";
      const input = `Dự án: ${projectName || "Chung"}
Tiêu đề công việc: ${title}
Mô tả: ${description || "(Không có mô tả chi tiết)"}`;

      const responseFormat = {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            subtasks: { type: "array", items: { type: "string" } },
            estimatedHours: { type: "number" },
          },
          required: ["subtasks", "estimatedHours"],
        },
      };

      const result = await callGeminiInteraction({
        apiKey: geminiKey,
        systemInstruction,
        input,
        responseFormat,
      });
      if (!result.ok) return jsonResponse({ error: result.error }, result.status);
      return jsonResponse({ data: JSON.parse(result.text) });
    }

    if (action === "daily_plan") {
      const todayISO = String(body.todayISO ?? new Date().toISOString().slice(0, 10));
      const tasksSummary = body.tasksSummary ?? [];

      const systemInstruction =
        "Bạn là trợ lý năng suất trên hệ thống QLCV Pro. Hãy lập kế hoạch hành động hôm nay thật ngắn gọn, thực tế, dễ đọc bằng tiếng Việt. " +
        "Sắp xếp thứ tự ưu tiên nên làm trước/sau, ước lượng số phiên Pomodoro (25 phút/phiên), và cảnh báo rõ các việc có nguy cơ trễ hạn.";
      const input = `Ngày hôm nay: ${todayISO}
Danh sách công việc đang mở / quá hạn / hôm nay:
${JSON.stringify(tasksSummary, null, 2)}

Hãy trình bày ngắn gọn theo các mục:
1. Thứ tự ưu tiên hôm nay (tối đa 5 việc quan trọng nhất + gợi ý số phiên Pomodoro)
2. Cảnh báo rủi ro / việc quá hạn cần xử lý ngay
3. Gợi ý điều phối nhanh cho nhóm (nếu thấy có việc chưa giao hoặc dồn việc).`;

      const result = await callGeminiInteraction({
        apiKey: geminiKey,
        systemInstruction,
        input,
      });
      if (!result.ok) return jsonResponse({ error: result.error }, result.status);
      return jsonResponse({ data: { text: result.text } });
    }

    if (action === "summarize_report") {
      const rawReport = String(body.rawReport ?? "").trim();
      if (!rawReport) {
        return jsonResponse({ error: "Không có nội dung báo cáo để tóm tắt." }, 400);
      }

      const systemInstruction =
        "Bạn là trợ lý điều hành dự án. Hãy viết lại báo cáo tiến độ dưới đây thành bản tóm tắt chuyên nghiệp, súc tích bằng tiếng Việt, sẵn sàng gửi ngay qua Zalo hoặc Email cho ban lãnh đạo/khách hàng. Giữ trung thực mọi số liệu và tên công việc.";
      const input = `Dữ liệu báo cáo thô:\n${rawReport}\n\nHãy trình bày gọn theo cấu trúc: Tổng quan -> Điểm nổi bật đã xong -> Đang triển khai -> Cảnh báo chậm/quá hạn (nếu có) -> Đề xuất bước tiếp theo.`;

      const result = await callGeminiInteraction({
        apiKey: geminiKey,
        systemInstruction,
        input,
      });
      if (!result.ok) return jsonResponse({ error: result.error }, result.status);
      return jsonResponse({ data: { text: result.text } });
    }

    if (action === "ask_workspace") {
      const question = String(body.question ?? "").trim();
      if (!question) {
        return jsonResponse({ error: "Vui lòng nhập câu hỏi." }, 400);
      }
      const todayISO = String(body.todayISO ?? new Date().toISOString().slice(0, 10));
      const workspaceSummary = body.workspaceSummary ?? {};

      const systemInstruction =
        "Bạn là trợ lý AI trên hệ thống QLCV Pro. " +
        "Chỉ trả lời dựa trên dữ liệu thực tế được cung cấp (dự án, thành viên, công việc). Không bịa đặt số liệu. Trả lời ngắn gọn, rõ ràng bằng tiếng Việt.";
      const input = `Ngày hôm nay: ${todayISO}
Dữ liệu hiện tại của hệ thống:
${JSON.stringify(workspaceSummary)}

Câu hỏi của người dùng: "${question}"`;

      const result = await callGeminiInteraction({
        apiKey: geminiKey,
        systemInstruction,
        input,
      });
      if (!result.ok) return jsonResponse({ error: result.error }, result.status);
      return jsonResponse({ data: { text: result.text } });
    }

    return jsonResponse({ error: `Hành động không hợp lệ: ${action}` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Lỗi máy chủ AI";
    return jsonResponse({ error: message }, 500);
  }
});
