import type { Priority } from "./constants";

type Task = { id: number; priority: Priority; createdAt: string; parentId: number | null };

/** Явний ранг, не алфавіт: high > medium > low. */
export const PRIORITY_RANK: Record<Priority, number> = { low: 0, medium: 1, high: 2 };

export type SortKey = "priority" | "createdAt";
export type SortOrder = "asc" | "desc";

export function sortTasks<T extends Pick<Task, "id" | "priority" | "createdAt">>(
  list: T[],
  sort: SortKey,
  order: SortOrder,
): T[] {
  const dir = order === "asc" ? 1 : -1;
  return [...list].sort((a, b) => {
    const primary =
      sort === "priority"
        ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        : a.createdAt.localeCompare(b.createdAt);
    if (primary !== 0) return primary * dir;
    // Стабільний тай-брейк за id, щоб порядок не «стрибав».
    return (a.id - b.id) * dir;
  });
}

export type TaskNode<T> = T & { children: T[] };

/** Підзадачі під батьком (один рівень). Підзадача без батька в вибірці показується окремо. */
export function groupTasks<T extends Pick<Task, "id" | "parentId">>(list: T[]): TaskNode<T>[] {
  const ids = new Set(list.map((t) => t.id));
  const childrenOf = new Map<number, T[]>();
  const roots: T[] = [];
  for (const t of list) {
    if (t.parentId != null && ids.has(t.parentId)) {
      childrenOf.set(t.parentId, [...(childrenOf.get(t.parentId) ?? []), t]);
    } else {
      roots.push(t);
    }
  }
  return roots.map((t) => ({ ...t, children: childrenOf.get(t.id) ?? [] }));
}
