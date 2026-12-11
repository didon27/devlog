import { it } from "vitest";
import { createDb } from "@/db";
import { createTask } from "@/lib/tasks/repository";
import { createTaskSchema } from "@/lib/tasks/validation";

/**
 * Кейси, що перевіряють рішення самої моделі: лише з EVAL_REAL=true і ключем.
 * У mock-режимі Vitest показує їх як skipped — не як пройдені.
 */
export const realModelIt = it.skipIf(
  !(process.env.EVAL_REAL === "true" && process.env.ANTHROPIC_API_KEY),
);

/** Свіжа БД у памʼяті з задачами. */
export function seededDb(titles: { title: string; priority?: "low" | "medium" | "high" }[] = []) {
  const db = createDb(":memory:");
  const tasks = titles.map((t) => createTask(createTaskSchema.parse(t), db));
  return { db, tasks };
}

/** Тіло позначеного блоку даних (`dataBlock`) з результату tool, розібране як JSON. */
export function parseToolResult<T = unknown>(content: string, tool: string): T {
  const m = content.match(new RegExp(`^<data label="tool_${tool}">\\n([\\s\\S]*)\\n</data>$`));
  if (!m) throw new Error(`Результат tool ${tool} не в блоці даних: ${content.slice(0, 80)}`);
  return JSON.parse(m[1]) as T;
}
