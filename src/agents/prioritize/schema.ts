// Схеми агента A. Без імпортів БД/SDK: безпечно для клієнтського бандла.
import { z } from "zod";
import type { Priority, Status } from "@/lib/tasks/constants";

export const MAX_PLAN_ITEMS = 7;

/** Вхід endpoint-а: скільки годин є сьогодні (необовʼязково). */
export const prioritizeInput = z.object({
  hoursAvailable: z
    .number({ error: "Кількість годин має бути числом" })
    .min(0.5, "Щонайменше 0.5 години")
    .max(16, "Не більше 16 годин")
    .nullable()
    .default(null),
});
export type PrioritizeInput = z.infer<typeof prioritizeInput>;

/** Structured output моделі. Порядок у масиві = порядок у плані. */
export const prioritizeOutput = z.object({
  items: z
    .array(
      z.object({
        taskId: z.number().int(),
        reason: z.string().min(1).max(400),
      }),
    )
    .max(MAX_PLAN_ITEMS),
  summary: z.string().min(1).max(600),
});
export type PrioritizeOutput = z.infer<typeof prioritizeOutput>;

/** Пункт плану для UI: назва/статус/пріоритет — з БД, не з виходу моделі. */
export type PlanItem = {
  taskId: number;
  reason: string;
  title: string;
  status: Status;
  priority: Priority;
  parentId: number | null;
};
export type PrioritizePlan = {
  items: PlanItem[];
  summary: string;
  /** Скільки пунктів плану прибрано: задачу видалили між циклом агента і збагаченням з БД. */
  deletedCount: number;
};
