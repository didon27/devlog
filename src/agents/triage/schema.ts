// Схеми агента D. Без імпортів БД/SDK: безпечно для клієнтського бандла.
import { z } from "zod";
import { PRIORITIES, STATUSES } from "@/lib/tasks/constants";

export const MAX_INPUT = 8000;
export const MAX_ITEMS = 20;

export const triageInput = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Вставте текст повідомлень")
    .max(MAX_INPUT, `Текст до ${MAX_INPUT} символів`),
});
export type TriageInput = z.infer<typeof triageInput>;

const newTask = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(2000),
  priority: z.enum(PRIORITIES),
});
export type TriageNewTask = z.infer<typeof newTask>;

const triageItem = z.object({
  action: z.enum(["create", "skip"]),
  /** Фрагмент вхідного тексту, до якого відноситься рішення. */
  source: z.string().trim().min(1).max(500),
  /** create: нова задача; skip: null. */
  task: newTask.nullable(),
  /** skip: noise — не задача; duplicate — вже є задача duplicateOf. create: null. */
  skipReason: z.enum(["noise", "duplicate"]).nullable(),
  duplicateOf: z.number().int().nullable(),
  note: z.string().trim().min(1).max(300),
});
export type TriageItem = z.infer<typeof triageItem>;

/** Вихід моделі. Конвенція рантайму: корінь object, nullable замість optional. */
export const triageOutput = z.object({
  items: z.array(triageItem).max(MAX_ITEMS),
  summary: z.string().trim().min(1).max(500),
});
export type TriageOutput = z.infer<typeof triageOutput>;

type TaskRef = { taskId: number; title: string; status: (typeof STATUSES)[number] };

/** Пропозиція для UI: після прибирання дублів і збагачення назвами з БД. */
export type TriageProposal = {
  summary: string;
  creates: (TriageNewTask & { source: string; note: string })[];
  skipped: {
    source: string;
    reason: "noise" | "duplicate";
    note: string;
    /** Наявна задача для duplicate; null — шум або задачу вже видалено. */
    duplicate: TaskRef | null;
  }[];
  /** Прибрані постобробкою create: точний збіг назви з наявною задачею або повтор у пропозиції. */
  removedDuplicates: {
    title: string;
    source: string;
    reason: "existing_task" | "repeated";
    existing: TaskRef | null;
  }[];
};
