import { runAgent, type RunDeps } from "@/agents/runtime/loop";
import type { AgentResponse } from "@/agents/runtime/types";
import { postprocess, type PostprocessContext } from "@/agents/shared/postprocess";
import { tasksById } from "@/agents/shared/tasks";
import { getDb, type ReadDb } from "@/db";
import { tasks } from "@/db/schema";
import { triageAgent } from "./agent";
import type { TriageInput, TriageOutput, TriageProposal } from "./schema";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase();

/**
 * Запуск агента D поверх спільного циклу. Нічого не пише в БД.
 * Після циклу: прибирання дублів назв (з трейсом), назви і статуси задач-дублів з БД.
 */
export async function runTriage(
  input: TriageInput,
  deps: RunDeps = {},
): Promise<AgentResponse<TriageProposal>> {
  const res = await runAgent(triageAgent, input, deps);
  const db = deps.db ?? getDb();
  return postprocess("triage", res, (output, ctx) => toProposal(output, db, ctx));
}

export function toProposal(
  output: TriageOutput,
  db: ReadDb,
  { note }: PostprocessContext,
): TriageProposal {
  // Id у duplicateOf рантайм уже перевірив (є в БД і бачені в запуску); назви — з БД, а не від моделі.
  const byId = tasksById(
    db,
    output.items.flatMap((i) => (i.duplicateOf != null ? [i.duplicateOf] : [])),
  );
  // Точний збіг назви з будь-якою наявною задачею (як у B для підзадач).
  const existingByTitle = new Map<string, TriageProposal["skipped"][number]["duplicate"]>();
  for (const t of db.select().from(tasks).all()) {
    const key = norm(t.title);
    if (!existingByTitle.has(key)) {
      existingByTitle.set(key, { taskId: t.id, title: t.title, status: t.status });
    }
  }

  const proposal: TriageProposal = {
    summary: output.summary,
    creates: [],
    skipped: [],
    removedDuplicates: [],
  };
  const proposed = new Set<string>();
  for (const item of output.items) {
    if (item.action === "create" && item.task) {
      const key = norm(item.task.title);
      const existing = existingByTitle.get(key) ?? null;
      if (existing || proposed.has(key)) {
        const reason = existing ? "existing_task" : "repeated";
        proposal.removedDuplicates.push({
          title: item.task.title,
          source: item.source,
          reason,
          existing,
        });
        note(
          existing
            ? `Прибрано дубль (вже є #${existing.taskId}): «${item.task.title}»`
            : `Прибрано дубль (повтор у пропозиції): «${item.task.title}»`,
        );
        continue;
      }
      proposed.add(key);
      proposal.creates.push({ ...item.task, source: item.source, note: item.note });
      continue;
    }
    let duplicate = null;
    if (item.duplicateOf != null) {
      const t = byId.get(item.duplicateOf);
      if (t) duplicate = { taskId: t.id, title: t.title, status: t.status };
      else note(`Посилання на #${item.duplicateOf} прибрано: задачу вже видалено`);
    }
    proposal.skipped.push({
      source: item.source,
      reason: item.skipReason ?? "noise",
      note: item.note,
      duplicate,
    });
  }
  return proposal;
}
