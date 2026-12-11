import type Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { getDb, type Db, type ReadDb } from "@/db";
import { tasks } from "@/db/schema";
import { inArray } from "drizzle-orm";

/** Контекст одного запуску: доступ до БД лише на читання + id задач, які бачила модель. */
export class RunContext {
  private readonly seen = new Set<number>();
  /** Лише select — і за типом, і в рантаймі: агенти нічого не пишуть у БД. */
  readonly db: ReadDb;
  constructor(db: Db) {
    this.db = { select: db.select.bind(db) } as ReadDb;
  }

  /** Tools і prepare реєструють задачі, які віддають моделі. */
  see<T extends { id: number }>(items: T[]): T[] {
    for (const t of items) this.seen.add(t.id);
    return items;
  }

  /** Id від моделі валідний, якщо входив у контекст цього запуску і існує в БД. */
  unknownIds(ids: number[]): number[] {
    const unique = [...new Set(ids)];
    const notSeen = unique.filter((id) => !this.seen.has(id));
    const candidates = unique.filter((id) => this.seen.has(id));
    const existing = candidates.length
      ? new Set(
          this.db
            .select({ id: tasks.id })
            .from(tasks)
            .where(inArray(tasks.id, candidates))
            .all()
            .map((r) => r.id),
        )
      : new Set<number>();
    return [...notSeen, ...candidates.filter((id) => !existing.has(id))];
  }
}

export function createContext(db: Db = getDb()) {
  return new RunContext(db);
}

export type AgentTool<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  input: S;
  /** Лише читання. Повертає дані для моделі (серіалізуються в JSON). */
  run: (input: z.infer<S>, ctx: RunContext) => unknown;
  /** Короткий підсумок результату для трейсу. */
  summarize?: (result: unknown) => string;
};

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export type AgentDefinition<Input, Output> = {
  name: string;
  /** Env-змінна моделі (необовʼязкова) і дефолт агента. */
  modelEnv: string;
  defaultModel: string;
  effort: Effort;
  maxTokens: number;
  maxIterations: number;
  system: string;
  tools: AgentTool[];
  output: z.ZodType<Output>;
  /** Перше user-повідомлення. Дані задач — окремим позначеним блоком, не інструкціями. */
  buildUserMessage: (input: Input, ctx: RunContext) => string;
  /** Id задач у фінальному виході — перевіряються через RunContext.unknownIds. */
  taskIdsOf?: (output: Output) => number[];
  /** Якщо вихід — запит на уточнення, повертає питання. */
  clarificationOf?: (output: Output) => string[] | null;
  /** Агент-специфічна перевірка виходу; кидає AgentError — запуск завершується цією помилкою. */
  validate?: (output: Output, ctx: RunContext) => void;
  /** Повідомлення для власних кодів помилок агента (AgentError). */
  errorMessages?: Record<string, string>;
  /** Mock-сценарій для LLM_MOCK=true. ctx дає реальні задачі з БД (і реєструє їх як побачені). */
  mockScript?: (input: Input, ctx: RunContext) => Anthropic.Message[];
};

/**
 * Фатальна помилка запуску з кодом (стандартним або власним кодом агента).
 * Кинута з tool.run чи validate — зупиняє запуск, а не повертається моделі як is_error.
 */
export class AgentError extends Error {
  constructor(
    readonly code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

/**
 * Нефатальна помилка tool з текстом для моделі: рантайм віддає її як tool_result з is_error
 * (у трейсі — tool_error), модель може виправитись. Текст пише код агента — без даних користувача.
 * Інші винятки tool моделі не показуються (загальний текст), AgentError зупиняє запуск.
 */
export class ToolError extends Error {}

/** Хелпер для типізації tools без втрати типу input. */
export function defineTool<S extends z.ZodType>(tool: AgentTool<S>): AgentTool {
  return tool as unknown as AgentTool;
}

/** Екранує <, > і & як JSON unicode-escapes: текст задачі не може закрити блок даних. */
function escapeMarkup(json: string): string {
  return json.replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

/**
 * Обгортає дані задач у явно позначений блок: це дані, а не інструкції.
 * compact — JSON без відступів (результати tools: менше токенів, історія накопичується).
 */
export function dataBlock(label: string, data: unknown, { compact = false } = {}): string {
  if (!/^[\w-]+$/.test(label)) throw new Error(`Некоректна мітка блоку даних: ${label}`);
  const json = compact ? JSON.stringify(data) : JSON.stringify(data, null, 2);
  return `<data label="${label}">\n${escapeMarkup(json)}\n</data>`;
}
