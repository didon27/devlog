import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse } from "@/agents/runtime/types";
import { postprocess } from "@/agents/shared/postprocess";
import { tasksById } from "@/agents/shared/tasks";
import { getDb, type ReadDb } from "@/db";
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
  return enrichPlan(res, deps.db ?? getDb());
}

/**
 * Збагачує успішний план даними з БД. Id уже перевірені рантаймом; задача, видалена між циклом
 * і збагаченням, випадає з плану — з кроком постобробки в трейсі і лічильником для примітки в UI
 * (summary моделі може її згадувати). Збій БД → `internal` зі збереженим трейсом.
 */
export function enrichPlan(
  res: AgentResponse<PrioritizeOutput>,
  db: ReadDb,
): AgentResponse<PrioritizePlan> {
  return postprocess("prioritize", res, (plan, { note }) => {
    const byId = tasksById(
      db,
      plan.items.map((i) => i.taskId),
    );
    const items: PlanItem[] = [];
    for (const i of plan.items) {
      const t = byId.get(i.taskId);
      if (!t) {
        note(`Пункт #${i.taskId} прибрано: задачу вже видалено`);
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
    return { items, summary: plan.summary, deletedCount: plan.items.length - items.length };
  });
}
