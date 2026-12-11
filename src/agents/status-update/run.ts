import { eq } from "drizzle-orm";
import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse, TraceStep } from "@/agents/runtime/types";
import { postprocess, type PostprocessContext } from "@/agents/shared/postprocess";
import { tasksById } from "@/agents/shared/tasks";
import { getDb, type ReadDb } from "@/db";
import { tasks } from "@/db/schema";
import { statusUpdateAgent } from "./agent";
import {
  MAX_NOTES_ROUNDS,
  type StatusUpdateInput,
  type StatusUpdateOutput,
  type StatusUpdateProposal,
} from "./schema";

function fail<T>(
  res: AgentResponse<unknown>,
  code: string,
  message: string,
  summary: string,
): AgentResponse<T> {
  const trace: TraceStep[] = [
    ...res.trace,
    { iteration: res.trace.at(-1)?.iteration ?? 0, kind: "error", summary: `${code}: ${summary}` },
  ];
  return { status: "error", error: { code, message }, trace };
}

/**
 * Запуск агента C поверх спільного циклу. Нічого не пише в БД.
 * Після циклу: ліміт запитів нотаток, «завершено» лише з підтвердженням, назви задач-блокерів з БД.
 */
export async function runStatusUpdate(
  input: StatusUpdateInput,
  deps: RunDeps = {},
): Promise<AgentResponse<StatusUpdateProposal>> {
  const res = await runAgent(statusUpdateAgent, input, deps);
  const db = deps.db ?? getDb();

  if (res.status === "needs_clarification" && input.round >= MAX_NOTES_ROUNDS) {
    return fail(
      res,
      "clarification_loop",
      "Агенту і далі бракує фактів — допишіть нотатки детальніше і запустіть ще раз.",
      "запит нотаток після відповіді",
    );
  }
  if (res.status === "ok" && res.proposal?.state === "done" && !input.notes) {
    // «Завершено» без статусу done і без слів користувача — модель «закрила» задачу сама.
    const task = db.select().from(tasks).where(eq(tasks.id, input.taskId)).get();
    if (task?.status !== "done") {
      return fail(
        res,
        "unconfirmed_done",
        "Агент назвав задачу завершеною, хоча вона не позначена як готова і нотаток немає. Спробуйте ще раз або додайте нотатки.",
        "«завершено» без статусу done і нотаток",
      );
    }
  }
  return postprocess("status-update", res, (output, ctx) => toProposal(input, output, db, ctx));
}

export function toProposal(
  input: Pick<StatusUpdateInput, "taskId" | "audience">,
  output: StatusUpdateOutput,
  db: ReadDb,
  { note }: PostprocessContext,
): StatusUpdateProposal {
  // Id блокерів рантайм уже перевірив; назви — з БД, а не від моделі.
  const byId = tasksById(
    db,
    (output.blockers ?? []).flatMap((b) => (b.taskId != null ? [b.taskId] : [])),
  );
  const blockers = (output.blockers ?? []).map((b) => {
    if (b.taskId == null) return { text: b.text, task: null };
    const t = byId.get(b.taskId);
    if (!t) {
      // Видалена між циклом і збагаченням: текст блокера лишається, посилання — ні.
      note(`Посилання блокера на #${b.taskId} знято: задачу вже видалено`);
      return { text: b.text, task: null };
    }
    return { text: b.text, task: { id: t.id, title: t.title } };
  });
  return {
    taskId: input.taskId,
    audience: input.audience,
    // validate гарантує state і message для kind "update" (лише він дає статус ok).
    state: output.state!,
    message: output.message!,
    blockers,
    nextSteps: output.nextSteps ?? [],
  };
}
