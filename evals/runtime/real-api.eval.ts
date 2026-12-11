import { describe, expect } from "vitest";
import { runAgent } from "@/agents/runtime/loop";
import { realCallModel } from "@/agents/runtime/model";
import { realModelIt, seededDb } from "../helpers";
import { fixtureAgent } from "./fixture-agent";

// Потребує реальної моделі: EVAL_REAL=true і ANTHROPIC_API_KEY. Інакше — skipped.
describe("рантайм агентів: реальний API", () => {
  realModelIt(
    "API приймає strict tools і JSON-схему виходу; цикл tool → фінал проходить",
    async () => {
      const { db, tasks } = seededDb([
        { title: "Fix prod outage", priority: "high" },
        { title: "Update docs", priority: "low" },
      ]);
      const res = await runAgent(
        fixtureAgent,
        { hint: "focus on urgent work" },
        {
          db,
          callModel: realCallModel,
        },
      );
      // Схема/tools, які API не приймає, дали б 400 → api_error.
      expect(res.error?.code, JSON.stringify(res.trace)).not.toBe("api_error");
      expect(res.status).toBe("ok");
      expect(res.trace.some((s) => s.kind === "tool_call" && s.tool === "list_tasks")).toBe(true);
      const ids = tasks.map((t) => t.id);
      expect(res.proposal?.taskIds?.every((id) => ids.includes(id))).toBe(true);
    },
    120_000,
  );
});
