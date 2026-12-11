import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db";
import { applyActions, applyRequestSchema } from "./apply";
import { createTask, listTasks, TaskError } from "./repository";
import { createTaskSchema } from "./validation";

let db: Db;
const q = { sort: "createdAt", order: "asc" } as const;
const parse = (actions: unknown[]) => applyRequestSchema.parse({ actions }).actions;

beforeEach(() => {
  db = createDb(":memory:");
});

describe("applyActions", () => {
  it("створює підзадачі й оновлює задачу в одній транзакції", () => {
    const parent = createTask(createTaskSchema.parse({ title: "P", description: "Старе" }), db);
    const res = applyActions(
      parse([
        { type: "create_task", task: { title: "c1", parentId: parent.id } },
        { type: "update_task", id: parent.id, patch: { priority: "high" } },
      ]),
      db,
    );
    expect(res.map((r) => r.type)).toEqual(["create_task", "update_task"]);
    const p = listTasks(q, db).find((t) => t.id === parent.id)!;
    expect(p.priority).toBe("high");
    expect(p.description).toBe("Старе");
    expect(listTasks(q, db)).toHaveLength(2);
  });

  it("помилка в будь-якій дії відкочує всі", () => {
    expect(() =>
      applyActions(
        parse([
          { type: "create_task", task: { title: "ok" } },
          { type: "update_task", id: 999, patch: { status: "done" } },
        ]),
        db,
      ),
    ).toThrow(/Дія #2/);
    expect(listTasks(q, db)).toHaveLength(0);
  });

  it("правила CRUD діють і тут (вкладеність лише на один рівень)", () => {
    const p = createTask(createTaskSchema.parse({ title: "P" }), db);
    const c = createTask(createTaskSchema.parse({ title: "c", parentId: p.id }), db);
    expect(() =>
      applyActions(parse([{ type: "create_task", task: { title: "gc", parentId: c.id } }]), db),
    ).toThrow(TaskError);
  });

  it("валідація входу: порожні дії, невідомий тип, порожня назва", () => {
    expect(applyRequestSchema.safeParse({ actions: [] }).success).toBe(false);
    expect(
      applyRequestSchema.safeParse({ actions: [{ type: "delete_task", id: 1 }] }).success,
    ).toBe(false);
    expect(
      applyRequestSchema.safeParse({ actions: [{ type: "create_task", task: { title: " " } }] })
        .success,
    ).toBe(false);
  });
});
