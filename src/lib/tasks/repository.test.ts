import { beforeEach, describe, expect, it } from "vitest";
import { createDb, type Db } from "@/db";
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  subtaskProgress,
  TaskError,
  updateTask,
} from "./repository";
import { createTaskSchema } from "./validation";

let db: Db;
const mk = (o: Record<string, unknown>) => createTask(createTaskSchema.parse(o), db);
const q = { sort: "createdAt", order: "desc" } as const;

beforeEach(() => {
  db = createDb(":memory:");
});

describe("репозиторій задач", () => {
  it("CRUD", () => {
    const t = mk({ title: "A" });
    expect(getTask(t.id, db).title).toBe("A");
    const u = updateTask(t.id, { status: "done", title: "B" }, db);
    expect(u).toMatchObject({ status: "done", title: "B" });
    expect(u.updatedAt >= t.updatedAt).toBe(true);
    deleteTask(t.id, db);
    expect(() => getTask(t.id, db)).toThrow(TaskError);
  });

  it("фільтр за статусом і сортування за рангом пріоритету", () => {
    mk({ title: "low", priority: "low" });
    mk({ title: "high", priority: "high" });
    mk({ title: "mid", priority: "medium", status: "done" });
    expect(listTasks({ ...q, sort: "priority", order: "desc" }, db).map((t) => t.title)).toEqual([
      "high",
      "mid",
      "low",
    ]);
    expect(listTasks({ ...q, status: "done" }, db).map((t) => t.title)).toEqual(["mid"]);
  });

  it("видалення батька каскадно видаляє підзадачі", () => {
    const p = mk({ title: "P" });
    mk({ title: "c1", parentId: p.id });
    mk({ title: "c2", parentId: p.id });
    expect(deleteTask(p.id, db).deletedChildren).toBe(2);
    expect(listTasks(q, db)).toHaveLength(0);
  });

  it("вкладеність лише на один рівень", () => {
    const p = mk({ title: "P" });
    const c = mk({ title: "c", parentId: p.id });
    expect(() => mk({ title: "gc", parentId: c.id })).toThrow(/один рівень/);
    expect(() => updateTask(p.id, { parentId: c.id }, db)).toThrow(TaskError);
    expect(() => mk({ title: "x", parentId: 999 })).toThrow(/не знайдено/);
  });

  it("оновлення неіснуючої задачі — not_found", () => {
    expect(() => updateTask(42, { title: "x" }, db)).toThrow(TaskError);
  });

  it("subtaskProgress: виконано / усього по батьках, незалежно від фільтра", () => {
    const p = mk({ title: "P" });
    mk({ title: "a", parentId: p.id, status: "done" });
    mk({ title: "b", parentId: p.id });
    const solo = mk({ title: "S" });
    expect(subtaskProgress(db)).toEqual({ [p.id]: { done: 1, total: 2 } });
    expect(subtaskProgress(db)[solo.id]).toBeUndefined();
  });
});
