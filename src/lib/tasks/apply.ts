import { z } from "zod";
import { getDb, type Db } from "@/db";
import type { Task } from "@/db/schema";
import { createTask, getTask, TaskError, updateTask } from "./repository";
import { createTaskSchema, DESCRIPTION_MAX, updateTaskSchema } from "./validation";

const id = z.number().int().positive();

/** Дії, які користувач підтвердив у UI після пропозиції агента. */
export const applyActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create_task"), task: createTaskSchema }),
  z.object({ type: z.literal("update_task"), id, patch: updateTaskSchema }),
  z.object({
    type: z.literal("append_to_description"),
    id,
    text: z.string().trim().min(1, "Порожній текст для доповнення").max(2000),
    source: z.string().trim().min(1, "Вкажіть джерело").max(100),
  }),
]);

export const applyRequestSchema = z.object({
  actions: z
    .array(applyActionSchema)
    .min(1, "Немає дій для застосування")
    .max(50, "Забагато дій за раз"),
});

export type ApplyAction = z.infer<typeof applyActionSchema>;
export type ApplyResult = { type: ApplyAction["type"]; task: Task };

/** Позначка джерела + новий контекст у кінці опису (семантика merge агента D). */
export function appendedDescription(current: string, text: string, source: string): string {
  const block = `— Доповнено (${source}):\n${text}`;
  return current.trim() ? `${current.trimEnd()}\n\n${block}` : block;
}

/** Виконує всі дії в одній транзакції: або всі, або жодної. */
export function applyActions(actions: ApplyAction[], db: Db = getDb()): ApplyResult[] {
  return db.transaction((tx) =>
    actions.map((action, index) => {
      try {
        switch (action.type) {
          case "create_task":
            return { type: action.type, task: createTask(action.task, tx) };
          case "update_task":
            return { type: action.type, task: updateTask(action.id, action.patch, tx) };
          case "append_to_description": {
            const current = getTask(action.id, tx);
            const description = appendedDescription(
              current.description,
              action.text,
              action.source,
            );
            if (description.length > DESCRIPTION_MAX) {
              throw new TaskError(`Опис перевищить ${DESCRIPTION_MAX} символів`, "invalid");
            }
            return { type: action.type, task: updateTask(action.id, { description }, tx) };
          }
        }
      } catch (e) {
        if (e instanceof TaskError) throw new TaskError(`Дія #${index + 1}: ${e.message}`, e.code);
        throw e;
      }
    }),
  );
}
