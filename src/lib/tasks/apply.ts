import { z } from "zod";
import { getDb, type Db } from "@/db";
import type { Task } from "@/db/schema";
import { createTask, TaskError, updateTask } from "./repository";
import { createTaskSchema, updateTaskSchema } from "./validation";

const id = z.number().int().positive();

/** Дії, які користувач підтвердив у UI після пропозиції агента. */
export const applyActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create_task"), task: createTaskSchema }),
  z.object({ type: z.literal("update_task"), id, patch: updateTaskSchema }),
]);

export const applyRequestSchema = z.object({
  actions: z
    .array(applyActionSchema)
    .min(1, "Немає дій для застосування")
    .max(50, "Забагато дій за раз"),
});

export type ApplyAction = z.infer<typeof applyActionSchema>;
export type ApplyResult = { type: ApplyAction["type"]; task: Task };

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
        }
      } catch (e) {
        if (e instanceof TaskError) throw new TaskError(`Дія #${index + 1}: ${e.message}`, e.code);
        throw e;
      }
    }),
  );
}
