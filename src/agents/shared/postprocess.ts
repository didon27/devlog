// Спільна постобробка результату агента після циклу (збагачення з БД, прибирання пунктів).
import type { AgentResponse, TraceStep } from "@/agents/runtime/types";

export type PostprocessContext = {
  /** Копія трейсу циклу; кроки постобробки дописуються сюди. */
  trace: TraceStep[];
  /** Крок постобробки (не рішення моделі) з номером останньої ітерації циклу. */
  note: (summary: string) => void;
};

/**
 * Перетворює успішну пропозицію агента `O` на пропозицію для UI `P`.
 * Не-ok статуси проходять без пропозиції. Виняток у `fn` (напр. збій БД) → `error` / `internal`,
 * трейс циклу зберігається, деталі — лише в лог сервера.
 */
export function postprocess<O, P>(
  agentName: string,
  res: AgentResponse<O>,
  fn: (output: O, ctx: PostprocessContext) => P,
): AgentResponse<P> {
  const { proposal, ...rest } = res;
  if (res.status !== "ok" || proposal === undefined) return rest;
  const iteration = res.trace.at(-1)?.iteration ?? 0;
  const trace = [...res.trace];
  try {
    const out = fn(proposal, {
      trace,
      note: (summary) => trace.push({ iteration, kind: "postprocess", summary }),
    });
    return { ...rest, trace, proposal: out };
  } catch (e) {
    console.error(`[agent ${agentName}] postprocess failed`, e);
    return {
      status: "error",
      error: { code: "internal", message: "Внутрішня помилка агента." },
      trace: [...res.trace, { iteration, kind: "error", summary: "internal: збій постобробки" }],
    };
  }
}
