import { z } from "zod";
import { defineTool } from "@/agents/runtime/agent";
import { getTaskTool, seeWithParents } from "@/agents/shared/tasks";
import type { ReadDb } from "@/db";
import { tasks, type Task } from "@/db/schema";
import { PRIORITIES, type Priority, type Status } from "@/lib/tasks/constants";
import { PRIORITY_RANK } from "@/lib/tasks/sort";

const DAY_MS = 86_400_000;
const OPEN_STATUSES = ["todo", "in-progress"] as const;

const daysSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / DAY_MS));

/** Короткий вигляд задачі для моделі (без опису). */
export type TaskRow = {
  id: number;
  title: string;
  status: Status;
  priority: Priority;
  ageDays: number;
  daysSinceUpdate: number;
  parentId: number | null;
  openSubtasks: number;
};

function openChildrenCount(all: Task[]): Map<number, number> {
  const m = new Map<number, number>();
  for (const t of all)
    if (t.parentId != null && t.status !== "done") m.set(t.parentId, (m.get(t.parentId) ?? 0) + 1);
  return m;
}

function toRow(t: Task, openChildren: Map<number, number>, now: number): TaskRow {
  return {
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    ageDays: daysSince(t.createdAt, now),
    daysSinceUpdate: daysSince(t.updatedAt, now),
    parentId: t.parentId,
    openSubtasks: openChildren.get(t.id) ?? 0,
  };
}

export const listTasksInput = z.object({
  status: z.enum(OPEN_STATUSES).nullable(),
  priority: z.enum(PRIORITIES).nullable(),
  minAgeDays: z.number().int().min(0).nullable(),
  limit: z.number().int().min(1).max(20),
});
export type ListTasksInput = z.infer<typeof listTasksInput>;

/** Відкриті задачі за фільтром: спершу вищий пріоритет, далі старші. Спільне для tool і mock. */
export function queryOpenTasks(db: ReadDb, f: ListTasksInput, now = Date.now()): TaskRow[] {
  const all = db.select().from(tasks).all();
  const open = openChildrenCount(all);
  return all
    .filter((t) => t.status !== "done")
    .filter((t) => (f.status ? t.status === f.status : true))
    .filter((t) => (f.priority ? t.priority === f.priority : true))
    .map((t) => toRow(t, open, now))
    .filter((r) => (f.minAgeDays != null ? r.ageDays >= f.minAgeDays : true))
    .sort(
      (a, b) =>
        PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
        b.ageDays - a.ageDays ||
        a.id - b.id,
    )
    .slice(0, f.limit);
}

export const DEFAULT_STALE_DAYS = 7;

export function overview(db: ReadDb, staleDays = DEFAULT_STALE_DAYS, now = Date.now()) {
  const all = db.select().from(tasks).all();
  const openTasks = all.filter((t) => t.status !== "done");
  const counts = Object.fromEntries(
    OPEN_STATUSES.map((s) => [
      s,
      Object.fromEntries(
        PRIORITIES.map((p) => [
          p,
          openTasks.filter((t) => t.status === s && t.priority === p).length,
        ]),
      ),
    ]),
  ) as Record<(typeof OPEN_STATUSES)[number], Record<Priority, number>>;
  const parents = new Set(openChildrenCount(all).keys());
  return {
    openTotal: openTasks.length,
    doneTotal: all.length - openTasks.length,
    open: counts,
    parentsWithOpenSubtasks: [...parents].filter((id) => openTasks.some((t) => t.id === id)).length,
    staleDays,
    staleOpen: openTasks.filter((t) => daysSince(t.updatedAt, now) >= staleDays).length,
    oldestOpenAgeDays: openTasks.length
      ? Math.max(...openTasks.map((t) => daysSince(t.createdAt, now)))
      : null,
  };
}

export const prioritizeTools = [
  defineTool({
    name: "get_overview",
    description:
      "Counts of open tasks by status and priority, number of parent tasks with open subtasks, how many open tasks were not updated for staleDays days (null = 7), age of the oldest open task. No titles or ids. Cheap first look at the backlog.",
    input: z.object({ staleDays: z.number().int().min(1).max(365).nullable() }),
    run: (input, ctx) => overview(ctx.db, input.staleDays ?? DEFAULT_STALE_DAYS),
    summarize: (r) => {
      const o = r as ReturnType<typeof overview>;
      return `Відкрито: ${o.openTotal} (в роботі ${Object.values(o.open["in-progress"]).reduce((a, b) => a + b, 0)}), батьків з відкритими підзадачами: ${o.parentsWithOpenSubtasks}`;
    },
  }),
  defineTool({
    name: "list_tasks",
    description:
      "List open tasks (never done ones), highest priority first, then oldest. Filters: status (null = todo and in-progress), priority, minAgeDays (created at least N days ago). Returns id, title, status, priority, ageDays, daysSinceUpdate, parentId, openSubtasks. No descriptions.",
    input: listTasksInput,
    // parentId теж віддаємо моделі — батька реєструємо, щоб get_task(parentId) працював.
    run: (input, ctx) => seeWithParents(ctx, queryOpenTasks(ctx.db, input)),
    summarize: (r) => `Задач: ${(r as unknown[]).length}`,
  }),
  getTaskTool({
    description:
      "Full task by id (only ids you already got from list_tasks or get_task): description, parent and subtasks with their statuses. Use for parents with open subtasks or unclear titles.",
    unknownIdHint: "use ids from list_tasks or get_task results.",
    extra: (task, ctx) => {
      const now = Date.now();
      const { ageDays, daysSinceUpdate, openSubtasks } = toRow(
        task,
        openChildrenCount(ctx.db.select().from(tasks).all()),
        now,
      );
      return { ageDays, daysSinceUpdate, openSubtasks };
    },
  }),
];
