import { inArray } from "drizzle-orm";
import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse } from "@/agents/runtime/types";
import { getDb, type ReadDb } from "@/db";
import { tasks } from "@/db/schema";
import { prioritizeAgent } from "./agent";
import type { PlanItem, PrioritizeInput, PrioritizeOutput, PrioritizePlan } from "./schema";

/**
 * Запуск агента A. Після успіху пункти плану збагачуються з БД (лише читання):
 * назва, статус і пріоритет у UI — з БД, а не з виходу моделі.
 */
export async function runPrioritize(
  input: PrioritizeInput,
  deps: RunDeps = {},
): Promise<AgentResponse<PrioritizePlan>> {
  const res = await runAgent(prioritizeAgent, input, deps);
  if (res.status !== "ok" || !res.proposal) {
    const { proposal: _drop, ...rest } = res;
    void _drop;
    return rest;
  }
  return enrichPlan({ ...res, proposal: res.proposal }, deps.db ?? getDb());
}

/**
 * Збагачує успішний план даними з БД. Id уже перевірені рантаймом; задача, видалена між циклом
 * і збагаченням, випадає з плану — з кроком у трейсі і лічильником для примітки в UI
 * (summary моделі може її згадувати).
 */
export function enrichPlan(
  res: AgentResponse<PrioritizeOutput> & { proposal: PrioritizeOutput },
  db: ReadDb,
): AgentResponse<PrioritizePlan> {
  const ids = res.proposal.items.map((i) => i.taskId);
  const rows = ids.length ? db.select().from(tasks).where(inArray(tasks.id, ids)).all() : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  const trace = [...res.trace];
  const iteration = trace.at(-1)?.iteration ?? 0;
  const items: PlanItem[] = [];
  for (const i of res.proposal.items) {
    const t = byId.get(i.taskId);
    if (!t) {
      trace.push({
        iteration,
        kind: "postprocess",
        summary: `Пункт #${i.taskId} прибрано: задачу вже видалено`,
      });
      continue;
    }
    items.push({
      taskId: t.id,
      reason: i.reason,
      title: t.title,
      status: t.status,
      priority: t.priority,
      parentId: t.parentId,
    });
  }
  return {
    ...res,
    trace,
    proposal: {
      items,
      summary: res.proposal.summary,
      deletedCount: res.proposal.items.length - items.length,
    },
  };
}
