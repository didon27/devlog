import { describe, expect, it, vi } from "vitest";
import { createContext } from "@/agents/runtime/agent";
import { postprocess } from "@/agents/shared/postprocess";
import { localDate, seeWithParents, taskDetails, tasksById } from "@/agents/shared/tasks";
import { createTask } from "@/lib/tasks/repository";
import { createTaskSchema } from "@/lib/tasks/validation";
import { seededDb } from "../helpers";

describe("спільні хелпери агентів", () => {
  it("postprocess: не-ok проходить без пропозиції; ok — кроки postprocess з номером останньої ітерації", () => {
    const failed = postprocess(
      "x",
      { status: "iteration_limit", trace: [{ iteration: 3, kind: "stop", summary: "ліміт" }] },
      () => {
        throw new Error("не викликається");
      },
    );
    expect(failed).toEqual({
      status: "iteration_limit",
      trace: [{ iteration: 3, kind: "stop", summary: "ліміт" }],
    });

    const trace = [{ iteration: 2, kind: "final" as const, summary: "ok" }];
    const ok = postprocess("x", { status: "ok", proposal: [1, 2], trace }, (o, { note }) => {
      note("прибрано 1");
      return o.slice(1);
    });
    expect(ok.proposal).toEqual([2]);
    expect(ok.trace.at(-1)).toEqual({ iteration: 2, kind: "postprocess", summary: "прибрано 1" });
    expect(trace).toHaveLength(1); // вхідний трейс не мутується
  });

  it("postprocess: виняток → internal без деталей, трейс циклу збережено", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = postprocess(
      "x",
      { status: "ok", proposal: 1, trace: [{ iteration: 1, kind: "final", summary: "ok" }] },
      () => {
        throw new Error("SQLITE_BUSY");
      },
    );
    spy.mockRestore();
    expect(res).toEqual({
      status: "error",
      error: { code: "internal", message: "Внутрішня помилка агента." },
      trace: [
        { iteration: 1, kind: "final", summary: "ok" },
        { iteration: 1, kind: "error", summary: "internal: збій постобробки" },
      ],
    });
  });

  it("seeWithParents і taskDetails: батько й підзадачі реєструються, чужий id — ToolError", () => {
    const { db } = seededDb();
    const add = (t: { title: string; parentId?: number }) =>
      createTask(createTaskSchema.parse(t), db);
    const parent = add({ title: "Батько" });
    const child = add({ title: "Дитина", parentId: parent.id });
    const sibling = add({ title: "Сусід", parentId: parent.id });
    const ctx = createContext(db);
    seeWithParents(ctx, [child]);
    expect(ctx.unknownIds([child.id, parent.id, sibling.id])).toEqual([sibling.id]);
    const { details } = taskDetails(ctx, parent.id, "hint");
    expect(details.subtasks.map((s) => s.id)).toEqual([child.id, sibling.id]);
    expect(ctx.unknownIds([sibling.id])).toEqual([]);
    expect(taskDetails(ctx, child.id, "hint").details.parent).toEqual({
      id: parent.id,
      title: "Батько",
      status: "todo",
    });
    expect(() => taskDetails(createContext(db), parent.id, "use ids from X.")).toThrow(
      `Task ${parent.id} is unknown here: use ids from X.`,
    );
    expect([...tasksById(db, [parent.id, parent.id, 9999]).keys()]).toEqual([parent.id]);
  });

  it("localDate: локальна дата, а не UTC", () => {
    const d = new Date(2026, 0, 2, 0, 30); // 00:30 2 січня за локальним часом
    expect(localDate(d)).toBe("2026-01-02");
  });
});
