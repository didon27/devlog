// Схеми агента C. Без імпортів БД/SDK: безпечно для клієнтського бандла.
import { z } from "zod";

/** Скільки разів агент може попросити нотатки в одному діалозі. */
export const MAX_NOTES_ROUNDS = 1;
export const MAX_QUESTIONS = 3;
export const NOTES_MAX = 2000;

export const AUDIENCES = ["team", "management"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const AUDIENCE_LABEL: Record<Audience, string> = {
  team: "Команда",
  management: "Менеджмент",
};

export const statusUpdateInput = z.object({
  taskId: z.number().int().positive(),
  audience: z.enum(AUDIENCES),
  /** Нотатки користувача про виконання; порожній рядок = немає. */
  notes: z
    .string()
    .trim()
    .max(NOTES_MAX, `Нотатки до ${NOTES_MAX} символів`)
    .nullable()
    .default(null)
    .transform((v) => (v ? v : null)),
  /** Скільки разів агент уже просив нотатки в цьому діалозі (0 — перший запуск). */
  round: z.number().int().min(0).max(MAX_NOTES_ROUNDS).default(0),
});
export type StatusUpdateInput = z.infer<typeof statusUpdateInput>;

export const STATES = ["on_track", "blocked", "done"] as const;
export type UpdateState = (typeof STATES)[number];
export const STATE_LABEL: Record<UpdateState, string> = {
  on_track: "За планом",
  blocked: "Є блокер",
  done: "Завершено",
};

/** Вихід моделі. Конвенція рантайму: корінь object, варіанти через kind, nullable замість optional. */
export const statusUpdateOutput = z.object({
  kind: z.enum(["update", "clarification"]),
  questions: z.array(z.string().trim().min(1).max(300)).max(MAX_QUESTIONS).nullable(),
  state: z.enum(STATES).nullable(),
  /** Текст для Slack. */
  message: z.string().trim().min(1).max(1200).nullable(),
  blockers: z
    .array(
      z.object({
        text: z.string().trim().min(1).max(300),
        /** Задача, що блокує, якщо є. */
        taskId: z.number().int().nullable(),
      }),
    )
    .max(5)
    .nullable(),
  nextSteps: z.array(z.string().trim().min(1).max(300)).max(5).nullable(),
});
export type StatusUpdateOutput = z.infer<typeof statusUpdateOutput>;

/** Пропозиція для UI: текст і стан; задачі блокерів — з назвами з БД. */
export type StatusUpdateProposal = {
  taskId: number;
  audience: Audience;
  state: UpdateState;
  message: string;
  blockers: { text: string; task: { id: number; title: string } | null }[];
  nextSteps: string[];
};
