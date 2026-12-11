import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "@/db";
import {
  AgentError,
  ToolError,
  createContext,
  dataBlock,
  type AgentDefinition,
  type RunContext,
} from "./agent";
import { hasApiKey, isMock, resolveModel } from "./config";
import { MockExhaustedError, realCallModel, scriptedCallModel, type CallModel } from "./model";
import { toApiSchema } from "./schema";
import type { AgentErrorCode, AgentResponse, StandardErrorCode, TraceStep } from "./types";

export type RunDeps = { callModel?: CallModel; db?: Db };

const MESSAGES: Record<StandardErrorCode, string> = {
  invalid_output:
    "Агент повернув відповідь у неочікуваному форматі. Нічого не змінено — спробуйте ще раз.",
  unknown_task_id: "Агент послався на задачу, якої немає в контексті. Результат відкинуто.",
  max_tokens: "Відповідь агента обрізано через ліміт токенів. Спробуйте ще раз.",
  refusal: "Модель відмовилась виконувати запит. Спробуйте переформулювати дані.",
  context_exceeded: "Забагато даних для одного запуску агента.",
  unexpected_stop: "Агент зупинився з неочікуваної причини.",
  api_error: "Помилка звернення до Claude API.",
  no_mock: "Для цього агента немає mock-сценарію (LLM_MOCK=true).",
  mock_exhausted: "Mock-сценарій агента закінчився раніше, ніж агент завершив роботу.",
  internal: "Внутрішня помилка агента.",
};

const LAST_STEP_NOTE =
  "Наступна відповідь — останній крок: tools більше недоступні. Дай фінальну відповідь у потрібному форматі з даних, які вже маєш.";

function short(value: unknown, max = 160): string {
  const s = typeof value === "string" ? value : (JSON.stringify(value) ?? String(value));
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

/** Підсумок для трейсу; збій summarize не має ламати запуск. */
function summarize(fn: ((r: unknown) => string) | undefined, out: unknown): string {
  try {
    return fn ? fn(out) : short(out ?? null);
  } catch {
    return short(out ?? null);
  }
}

function apiErrorMessage(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return "Невалідний ANTHROPIC_API_KEY.";
  if (e instanceof Anthropic.RateLimitError)
    return "Перевищено ліміт запитів до Claude API. Спробуйте пізніше.";
  if (e instanceof Anthropic.APIConnectionError) return "Немає зʼєднання з Claude API.";
  if (e instanceof Anthropic.APIError)
    return `Claude API повернув помилку ${e.status ?? ""}`.trim() + ".";
  return MESSAGES.api_error;
}

class Run<Input, Output> {
  readonly trace: TraceStep[] = [];
  constructor(private readonly def: AgentDefinition<Input, Output>) {}

  fail(
    code: AgentErrorCode,
    iteration: number,
    detail?: string,
    stopReason?: string,
    message?: string,
  ): AgentResponse<Output> {
    this.trace.push({
      iteration,
      kind: "error",
      summary: detail ? `${code}: ${detail}` : code,
      ...(stopReason ? { stopReason } : {}),
    });
    const text =
      message ??
      this.def.errorMessages?.[code] ??
      MESSAGES[code as StandardErrorCode] ??
      MESSAGES.internal;
    return { status: "error", error: { code, message: text }, trace: this.trace };
  }
}

/**
 * Спільний агентний цикл. Нічого не пише в БД: результат — лише пропозиція.
 * stop_reason перевіряється до читання content; вихід і аргументи tools — через Zod.
 * Не кидає винятків: будь-яка помилка повертається статусом error разом із трейсом.
 */
export async function runAgent<Input, Output>(
  def: AgentDefinition<Input, Output>,
  input: Input,
  deps: RunDeps = {},
): Promise<AgentResponse<Output>> {
  const run = new Run(def);
  let iteration = 0;
  try {
    const ctx = createContext(deps.db);
    let callModel = deps.callModel;
    if (!callModel) {
      if (isMock()) {
        if (!def.mockScript) return run.fail("no_mock", 0);
        callModel = scriptedCallModel(def.mockScript(input, ctx));
      } else if (!hasApiKey()) {
        return { status: "no_key", trace: run.trace };
      } else {
        callModel = realCallModel;
      }
    }
    return await loop(def, input, ctx, callModel, run, (i) => (iteration = i));
  } catch (e) {
    if (e instanceof AgentError) return run.fail(e.code, iteration, e.message);
    if (e instanceof MockExhaustedError) return run.fail("mock_exhausted", iteration);
    console.error(e);
    return run.fail("internal", iteration, e instanceof Error ? e.message : String(e));
  }
}

async function loop<Input, Output>(
  def: AgentDefinition<Input, Output>,
  input: Input,
  ctx: RunContext,
  callModel: CallModel,
  run: Run<Input, Output>,
  setIteration: (i: number) => void,
): Promise<AgentResponse<Output>> {
  const { trace } = run;
  const tools: Anthropic.Tool[] = def.tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: toApiSchema(t.input, `${def.name}.${t.name}`) as Anthropic.Tool.InputSchema,
    strict: true,
  }));
  // system, tools і output_config незмінні впродовж циклу (preserved thinking, кеш).
  const base = {
    model: resolveModel(def.modelEnv, def.defaultModel),
    max_tokens: def.maxTokens,
    system: def.system,
    tools,
    output_config: {
      effort: def.effort,
      format: {
        type: "json_schema" as const,
        schema: toApiSchema(def.output, `${def.name}.output`),
      },
    },
  };
  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: def.buildUserMessage(input, ctx) },
  ];

  for (let iteration = 1; iteration <= def.maxIterations; iteration++) {
    setIteration(iteration);
    let res: Anthropic.Message;
    try {
      res = await callModel({ ...base, messages });
    } catch (e) {
      if (e instanceof MockExhaustedError) throw e;
      const detail = e instanceof Error ? e.message : String(e);
      return run.fail("api_error", iteration, detail, undefined, apiErrorMessage(e));
    }
    const stop = res.stop_reason ?? "null";

    switch (res.stop_reason) {
      case "tool_use": {
        // Увесь content без змін — разом із thinking-блоками.
        messages.push({ role: "assistant", content: res.content });
        const results: Anthropic.ToolResultBlockParam[] = [];
        for (const block of res.content) {
          if (block.type !== "tool_use") continue;
          const tool = def.tools.find((t) => t.name === block.name);
          const errorResult = (message: string) => {
            trace.push({
              iteration,
              kind: "tool_error",
              tool: block.name,
              summary: short(message),
            });
            results.push({
              type: "tool_result",
              tool_use_id: block.id,
              content: message,
              is_error: true,
            });
          };
          if (!tool) {
            errorResult(`Невідомий tool: ${block.name}`);
            continue;
          }
          const parsed = tool.input.safeParse(block.input);
          if (!parsed.success) {
            errorResult(
              `Невалідні аргументи: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
            );
            continue;
          }
          let out: unknown;
          try {
            out = await tool.run(parsed.data, ctx);
          } catch (e) {
            if (e instanceof AgentError) throw e; // фатальна помилка агента
            if (e instanceof ToolError) {
              errorResult(e.message); // текст для моделі від коду tool
              continue;
            }
            // Деталі (SQL, стек) — лише в лог сервера; моделі й UI — загальний текст.
            console.error(`[agent ${def.name}] tool ${tool.name} failed`, e);
            errorResult(
              "Внутрішня помилка tool. Спробуй інший запит або дай відповідь з наявних даних.",
            );
            continue;
          }
          trace.push({
            iteration,
            kind: "tool_call",
            tool: tool.name,
            input: parsed.data,
            summary: summarize(tool.summarize, out),
          });
          // Результат tool — дані користувачів (назви, описи): позначений блок, як у user-повідомленні;
          // текст не може закрити блок. Компактний JSON — результати накопичуються в історії.
          // undefined не серіалізується — віддаємо моделі явний null.
          results.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: dataBlock(`tool_${tool.name}`, out ?? null, { compact: true }),
          });
        }
        if (results.length === 0)
          return run.fail("unexpected_stop", iteration, "tool_use без жодного виклику", stop);
        // Усі tool_result — в одному user-повідомленні, першими в content; текст — лише після них.
        const content: Anthropic.ContentBlockParam[] = [...results];
        if (iteration + 1 === def.maxIterations) {
          content.push({ type: "text", text: LAST_STEP_NOTE });
          trace.push({
            iteration,
            kind: "stop",
            summary: "Попереджено модель: наступний крок останній",
          });
        }
        messages.push({ role: "user", content });
        continue;
      }

      case "end_turn": {
        const text = res.content
          .filter((b): b is Anthropic.TextBlock => b.type === "text")
          .map((b) => b.text)
          .join("");
        let json: unknown;
        try {
          json = JSON.parse(text);
        } catch {
          return run.fail("invalid_output", iteration, "не JSON", stop);
        }
        const parsed = def.output.safeParse(json);
        if (!parsed.success) {
          const issues = parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; ");
          return run.fail("invalid_output", iteration, short(issues), stop);
        }
        const output = parsed.data;
        const unknown = def.taskIdsOf ? ctx.unknownIds(def.taskIdsOf(output)) : [];
        if (unknown.length)
          return run.fail("unknown_task_id", iteration, `id ${unknown.join(", ")}`, stop);
        def.validate?.(output, ctx);

        const questions = def.clarificationOf?.(output);
        if (questions && questions.length) {
          trace.push({
            iteration,
            kind: "clarification",
            summary: `Питань: ${questions.length}`,
            stopReason: stop,
          });
          return { status: "needs_clarification", questions, trace };
        }
        trace.push({
          iteration,
          kind: "final",
          summary: "Пропозицію сформовано",
          stopReason: stop,
        });
        return { status: "ok", proposal: output, trace };
      }

      case "max_tokens":
        return run.fail("max_tokens", iteration, undefined, stop);
      case "refusal":
        return run.fail("refusal", iteration, undefined, stop);
      case "model_context_window_exceeded":
        return run.fail("context_exceeded", iteration, undefined, stop);
      default:
        // pause_turn (server tools не використовуємо), stop_sequence (не задаємо), невідомі.
        return run.fail("unexpected_stop", iteration, stop, stop);
    }
  }

  trace.push({
    iteration: def.maxIterations,
    kind: "stop",
    summary: `Вичерпано ліміт ітерацій (${def.maxIterations})`,
  });
  return { status: "iteration_limit", trace };
}
