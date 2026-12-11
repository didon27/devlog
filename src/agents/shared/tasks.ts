// Спільні tools і хелпери для агентів, що читають задачі (A, B; далі C, D).
// Лише читання: доступ до БД — через ctx.db (select).
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { ToolError, defineTool, type AgentTool, type RunContext } from "@/agents/runtime/agent";
import type { ReadDb } from "@/db";
import { tasks, type Task } from "@/db/schema";

export const DESCRIPTION_LIMIT = 1000;

/** Короткий вигляд задачі для моделі (без опису). */
export const briefTask = (t: Task) => ({
  id: t.id,
  title: t.title,
  status: t.status,
  priority: t.priority,
  parentId: t.parentId,
});

/**
 * Реєструє задачі, віддані моделі, разом з їхніми батьками: модель бачить `parentId`,
 * тож `get_task(parentId)` і батько у фінальному виході мають проходити перевірку id.
 */
export function seeWithParents<T extends { id: number; parentId: number | null }>(
  ctx: RunContext,
  rows: T[],
): T[] {
  ctx.see(rows);
  ctx.see(rows.flatMap((r) => (r.parentId != null ? [{ id: r.parentId }] : [])));
  return rows;
}

/** Задачі за id (порядок не гарантовано). Для збагачення виходу моделі даними з БД. */
export function tasksById(db: ReadDb, ids: number[]): Map<number, Task> {
  const unique = [...new Set(ids)];
  const rows = unique.length ? db.select().from(tasks).where(inArray(tasks.id, unique)).all() : [];
  return new Map(rows.map((t) => [t.id, t]));
}

/** Задачі, у назві або описі яких є query (без урахування регістру, усі статуси). */
export function searchTasksByText(db: ReadDb, query: string): Task[] {
  const q = query.toLocaleLowerCase();
  // Пошук у JS: SQLite LIKE не ігнорує регістр для кирилиці.
  return db
    .select()
    .from(tasks)
    .all()
    .filter((t) => `${t.title}\n${t.description}`.toLocaleLowerCase().includes(q));
}

/**
 * Задача з описом, батьком і підзадачами. Id — лише з того, що модель уже бачила;
 * чужий або вигаданий → ToolError (is_error з поясненням, модель може виправитись).
 * Підзадачі й батько реєструються як побачені.
 */
export function taskDetails(ctx: RunContext, id: number, unknownIdHint: string) {
  const task = ctx.db.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!task || ctx.unknownIds([id]).length) {
    throw new ToolError(`Task ${id} is unknown here: ${unknownIdHint}`);
  }
  const parent =
    task.parentId != null
      ? ctx.db.select().from(tasks).where(eq(tasks.id, task.parentId)).get()
      : undefined;
  const subtasks = ctx.db.select().from(tasks).where(eq(tasks.parentId, id)).all();
  ctx.see(subtasks);
  if (parent) ctx.see([parent]);
  return {
    task,
    details: {
      ...briefTask(task),
      description: task.description.slice(0, DESCRIPTION_LIMIT),
      parent: parent ? { id: parent.id, title: parent.title, status: parent.status } : null,
      subtasks: subtasks.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        priority: t.priority,
      })),
    },
  };
}

export type TaskDetails = ReturnType<typeof taskDetails>["details"];

/**
 * Tool `get_task` для агента: опис і підказка для чужого id — свої; `extra` додає агентські поля.
 * Підсумок у трейсі: «#12, підзадач: 3».
 */
export function getTaskTool(opts: {
  description: string;
  unknownIdHint: string;
  extra?: (task: Task, ctx: RunContext) => Record<string, unknown>;
}): AgentTool {
  return defineTool({
    name: "get_task",
    description: opts.description,
    input: z.object({ id: z.number().int() }),
    run: ({ id }, ctx) => {
      const { task, details } = taskDetails(ctx, id, opts.unknownIdHint);
      return { ...details, ...opts.extra?.(task, ctx) };
    },
    summarize: (r) => {
      const d = r as TaskDetails;
      return `#${d.id}, підзадач: ${d.subtasks.length}`;
    },
  });
}

/** Сьогоднішня дата за локальним часом сервера (YYYY-MM-DD), а не UTC. */
export function localDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
