import { describe, expect, it } from "vitest";
import { groupTasks, sortTasks } from "./sort";

const t = (
  id: number,
  priority: "low" | "medium" | "high",
  createdAt: string,
  parentId: number | null = null,
) => ({
  id,
  priority,
  createdAt,
  parentId,
});

describe("sortTasks", () => {
  const list = [
    t(1, "low", "2026-01-01"),
    t(2, "high", "2026-01-02"),
    t(3, "medium", "2026-01-03"),
  ];

  it("ранг пріоритету: high вище за medium, medium вище за low (не алфавіт)", () => {
    expect(sortTasks(list, "priority", "desc").map((x) => x.id)).toEqual([2, 3, 1]);
    expect(sortTasks(list, "priority", "asc").map((x) => x.id)).toEqual([1, 3, 2]);
  });

  it("за датою створення в обидва боки", () => {
    expect(sortTasks(list, "createdAt", "asc").map((x) => x.id)).toEqual([1, 2, 3]);
    expect(sortTasks(list, "createdAt", "desc").map((x) => x.id)).toEqual([3, 2, 1]);
  });

  it("рівні ключі — стабільно за id", () => {
    const eq = [t(5, "high", "d"), t(4, "high", "d")];
    expect(sortTasks(eq, "priority", "desc").map((x) => x.id)).toEqual([5, 4]);
    expect(sortTasks(eq, "priority", "asc").map((x) => x.id)).toEqual([4, 5]);
  });

  it("не мутує вхід", () => {
    const copy = [...list];
    sortTasks(list, "priority", "desc");
    expect(list).toEqual(copy);
  });
});

describe("groupTasks", () => {
  it("підзадачі під батьком, порядок збережено", () => {
    const g = groupTasks([
      t(1, "low", "a"),
      t(2, "low", "a", 1),
      t(3, "low", "a", 1),
      t(4, "low", "a"),
    ]);
    expect(g.map((n) => [n.id, n.children.map((c) => c.id)])).toEqual([
      [1, [2, 3]],
      [4, []],
    ]);
  });

  it("підзадача без батька у вибірці (відфільтрований) показується окремо", () => {
    const g = groupTasks([t(2, "low", "a", 1)]);
    expect(g.map((n) => n.id)).toEqual([2]);
  });
});
