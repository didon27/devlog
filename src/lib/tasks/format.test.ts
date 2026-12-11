import { describe, expect, it } from "vitest";
import { formatAge, plural } from "./format";

describe("formatAge", () => {
  // Локальний час: тест не залежить від часового поясу машини.
  const now = new Date(2026, 11, 11, 10, 0);
  const at = (d: number, h: number) => new Date(2026, 11, d, h, 0).toISOString();
  it("календарні дні: сьогодні, вчора о 23:00 — уже «1 дн.», далі повні дні", () => {
    expect(formatAge(at(11, 0), now)).toBe("сьогодні");
    expect(formatAge(at(10, 23), now)).toBe("1 дн.");
    expect(formatAge(new Date(2026, 10, 29, 12).toISOString(), now)).toBe("12 дн.");
  });
  it("дата в майбутньому (зсув годинника) — не відʼємна", () => {
    expect(formatAge(at(12, 9), now)).toBe("сьогодні");
  });
  it("plural: 1 / 2–4 / 5+, винятки 11–14", () => {
    const f = ["задачу", "задачі", "задач"] as [string, string, string];
    expect([1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 111].map((n) => plural(n, f))).toEqual([
      "задачу",
      "задачі",
      "задачі",
      "задач",
      "задач",
      "задач",
      "задач",
      "задачу",
      "задачі",
      "задач",
      "задач",
    ]);
  });
});
