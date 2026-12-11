import { inArray } from "drizzle-orm";
import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse } from "@/agents/runtime/types";
import { getDb } from "@/db";
import { tasks } from "@/db/schema";
import { prioritizeAgent } from "./agent";
import type { PlanItem, PrioritizeInput, PrioritizePlan } from "./schema";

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
  const ids = res.proposal.items.map((i) => i.taskId);
  const db = deps.db ?? getDb();
  const rows = ids.length ? db.select().from(tasks).where(inArray(tasks.id, ids)).all() : [];
  const byId = new Map(rows.map((r) => [r.id, r]));
  // Id уже перевірені рантаймом; задача, видалена між циклом і збагаченням, просто випадає.
  const items: PlanItem[] = res.proposal.items.flatMap((i) => {
    const t = byId.get(i.taskId);
    return t
      ? [
          {
            taskId: t.id,
            reason: i.reason,
            title: t.title,
            status: t.status,
            priority: t.priority,
            parentId: t.parentId,
          },
        ]
      : [];
  });
  return { ...res, proposal: { items, summary: res.proposal.summary } };
}
