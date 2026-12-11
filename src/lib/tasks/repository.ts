import { count, eq, isNotNull, sql } from "drizzle-orm";
import { getDb, type DbLike, type ReadDb } from "@/db";
import { tasks, type Task } from "@/db/schema";
import { sortTasks } from "./sort";
import type { CreateTaskInput, ListQuery, UpdateTaskInput } from "./validation";

/** Помилка доменних правил (→ 400/404 у API). */
export class TaskError extends Error {
  constructor(
    message: string,
    public readonly code: "not_found" | "invalid",
  ) {
    super(message);
  }
}

function checkParent(db: DbLike, parentId: number | null | undefined, selfId?: number) {
  if (parentId == null) return;
  if (parentId === selfId) throw new TaskError("Задача не може бути батьком самої себе", "invalid");
  const parent = db.select().from(tasks).where(eq(tasks.id, parentId)).get();
  if (!parent) throw new TaskError("Батьківську задачу не знайдено", "invalid");
  if (parent.parentId != null) throw new TaskError("Вкладеність лише на один рівень", "invalid");
  if (selfId != null) {
    const hasChildren = db.select().from(tasks).where(eq(tasks.parentId, selfId)).get();
    if (hasChildren)
      throw new TaskError("Задача з підзадачами не може стати підзадачею", "invalid");
  }
}

export function listTasks(query: ListQuery, db: ReadDb = getDb()): Task[] {
  const rows = query.status
    ? db.select().from(tasks).where(eq(tasks.status, query.status)).all()
    : db.select().from(tasks).all();
  return sortTasks(rows, query.sort, query.order);
}

export function getTask(id: number, db: ReadDb = getDb()): Task {
  const task = db.select().from(tasks).where(eq(tasks.id, id)).get();
  if (!task) throw new TaskError("Задачу не знайдено", "not_found");
  return task;
}

export function createTask(input: CreateTaskInput, db: DbLike = getDb()): Task {
  checkParent(db, input.parentId);
  return db
    .insert(tasks)
    .values({ ...input, parentId: input.parentId ?? null })
    .returning()
    .get();
}

export function updateTask(id: number, input: UpdateTaskInput, db: DbLike = getDb()): Task {
  getTask(id, db);
  if (input.parentId !== undefined) checkParent(db, input.parentId, id);
  return db
    .update(tasks)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(tasks.id, id))
    .returning()
    .get();
}

/** Видаляє задачу; підзадачі зникають каскадом. Повертає кількість видалених підзадач. */
export function deleteTask(id: number, db: DbLike = getDb()): { deletedChildren: number } {
  getTask(id, db);
  const children = db.select().from(tasks).where(eq(tasks.parentId, id)).all().length;
  db.delete(tasks).where(eq(tasks.id, id)).run();
  return { deletedChildren: children };
}

export type SubtaskProgress = Record<number, { done: number; total: number }>;

/** Прогрес підзадач по всій БД (не залежить від фільтра списку): parentId → виконано / усього. */
export function subtaskProgress(db: ReadDb = getDb()): SubtaskProgress {
  const rows = db
    .select({
      parentId: tasks.parentId,
      total: count(),
      done: sql<number>`sum(case when ${tasks.status} = 'done' then 1 else 0 end)`,
    })
    .from(tasks)
    .where(isNotNull(tasks.parentId))
    .groupBy(tasks.parentId)
    .all();
  return Object.fromEntries(
    rows.map((r) => [r.parentId!, { done: Number(r.done), total: r.total }]),
  );
}
