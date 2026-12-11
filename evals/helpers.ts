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
