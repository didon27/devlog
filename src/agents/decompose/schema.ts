// Схеми агента B. Без імпортів БД/SDK: безпечно для клієнтського бандла.
import { z } from "zod";
import { PRIORITIES, STATUSES } from "@/lib/tasks/constants";

export const MAX_CLARIFICATION_ROUNDS = 2;
export const MAX_QUESTIONS = 3;
export const MAX_SUBTASKS = 10;

const qa = z.object({
  question: z.string().trim().min(1).max(300),
  answer: z.string().trim().min(1, "Відповідь не може бути порожньою").max(500),
});
export type QA = z.infer<typeof qa>;

export const decomposeInput = z.object({
  taskId: z.number().int().positive(),
  /** Раунди уточнень: питання агента + відповіді користувача. */
  clarifications: z
    .array(z.array(qa).min(1).max(MAX_QUESTIONS))
    .max(MAX_CLARIFICATION_ROUNDS, "Забагато раундів уточнень")
    .default([]),
});
export type DecomposeInput = z.infer<typeof decomposeInput>;

const subtask = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000),
  priority: z.enum(PRIORITIES),
});
export type ProposedSubtask = z.infer<typeof subtask>;

/** Вихід моделі. Конвенція рантайму: корінь object, варіанти через kind, nullable замість optional. */
export const decomposeOutput = z.object({
  kind: z.enum(["subtasks", "clarification"]),
  questions: z.array(z.string().trim().min(1).max(300)).max(MAX_QUESTIONS).nullable(),
  subtasks: z.array(subtask).max(MAX_SUBTASKS).nullable(),
  /** Наявні задачі, що вже покривають частину роботи. */
  existing: z
    .array(z.object({ taskId: z.number().int(), note: z.string().trim().min(1).max(300) }))
    .max(10)
    .nullable(),
  rationale: z.string().trim().min(1).max(800).nullable(),
});
export type DecomposeOutput = z.infer<typeof decomposeOutput>;

/** Пропозиція для UI: вихід моделі після прибирання дублів і збагачення назвами з БД. */
export type DecomposeProposal = {
  parentId: number;
  subtasks: ProposedSubtask[];
  existing: { taskId: number; title: string; status: (typeof STATUSES)[number]; note: string }[];
  rationale: string;
  /** Прибрані дублі: збіг з наявною підзадачею або повтор усередині пропозиції. */
  removedDuplicates: { title: string; reason: "existing_subtask" | "repeated" }[];
};
