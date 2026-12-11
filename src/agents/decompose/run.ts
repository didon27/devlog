import { eq } from "drizzle-orm";
import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse, TraceStep } from "@/agents/runtime/types";
import { postprocess, type PostprocessContext } from "@/agents/shared/postprocess";
import { tasksById } from "@/agents/shared/tasks";
import { getDb, type ReadDb } from "@/db";
import { tasks } from "@/db/schema";
import { decomposeAgent } from "./agent";
import {
  MAX_CLARIFICATION_ROUNDS,
  type DecomposeInput,
  type DecomposeOutput,
  type DecomposeProposal,
} from "./schema";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase();

/**
 * Запуск агента B поверх спільного циклу. Нічого не пише в БД.
 * Після циклу: ліміт раундів уточнень, прибирання дублів назв (з трейсом), назви `existing` з БД.
 */
export async function runDecompose(
  input: DecomposeInput,
  deps: RunDeps = {},
): Promise<AgentResponse<DecomposeProposal>> {
  const res = await runAgent(decomposeAgent, input, deps);
  const lastIteration = res.trace.at(-1)?.iteration ?? 0;

  if (
    res.status === "needs_clarification" &&
    input.clarifications.length >= MAX_CLARIFICATION_ROUNDS
  ) {
    const trace: TraceStep[] = [
      ...res.trace,
      {
        iteration: lastIteration,
        kind: "error",
        summary: `clarification_loop: уточнення після ${MAX_CLARIFICATION_ROUNDS} раундів`,
      },
    ];
    return {
      status: "error",
      error: {
        code: "clarification_loop",
        message: "Агент і далі не розуміє задачу — доповніть її опис і запустіть ще раз.",
      },
      trace,
    };
  }
  const db = deps.db ?? getDb();
  return postprocess("decompose", res, (output, ctx) => toProposal(input.taskId, output, db, ctx));
}

const REASON_LABEL = {
  existing_subtask: "вже є підзадача",
  repeated: "повтор у пропозиції",
} as const;

export function toProposal(
  parentId: number,
  output: DecomposeOutput,
  db: ReadDb,
  { note }: PostprocessContext,
): DecomposeProposal {
  // Дубль — точний збіг назви з наявною підзадачею або з попереднім пунктом: прибираємо лише пункт.
  const existingTitles = new Set(
    db
      .select({ title: tasks.title })
      .from(tasks)
      .where(eq(tasks.parentId, parentId))
      .all()
      .map((t) => norm(t.title)),
  );
  const proposed = new Set<string>();
  const subtasks = [];
  const removedDuplicates: DecomposeProposal["removedDuplicates"] = [];
  for (const s of output.subtasks ?? []) {
    const key = norm(s.title);
    const reason = existingTitles.has(key)
      ? "existing_subtask"
      : proposed.has(key)
        ? "repeated"
        : null;
    if (reason) {
      removedDuplicates.push({ title: s.title, reason });
      note(`Прибрано дубль (${REASON_LABEL[reason]}): «${s.title}»`);
      continue;
    }
    proposed.add(key);
    subtasks.push(s);
  }

  // Id у existing рантайм уже перевірив (є в БД і бачені в запуску); назви — з БД, а не від моделі.
  const byId = tasksById(
    db,
    (output.existing ?? []).map((e) => e.taskId),
  );
  // Без самої задачі і без повторів одного id (перший запис виграє).
  const shown = new Set<number>([parentId]);
  const existing = (output.existing ?? []).flatMap((e) => {
    const t = byId.get(e.taskId);
    if (!t) {
      // Видалена між циклом і збагаченням — як у A: крок постобробки, а не мовчки.
      note(`«Вже є» #${e.taskId} прибрано: задачу вже видалено`);
      return [];
    }
    if (shown.has(t.id)) return [];
    shown.add(t.id);
    return [{ taskId: t.id, title: t.title, status: t.status, note: e.note }];
  });

  return { parentId, subtasks, existing, rationale: output.rationale ?? "", removedDuplicates };
}
