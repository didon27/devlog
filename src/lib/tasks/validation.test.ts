import { describe, expect, it } from "vitest";
import { createTaskSchema, listQuerySchema, updateTaskSchema } from "./validation";

describe("createTaskSchema", () => {
  it("дефолти", () => {
    expect(createTaskSchema.parse({ title: "  Зробити  " })).toMatchObject({
      title: "Зробити",
      description: "",
      status: "todo",
      priority: "medium",
    });
  });

  it.each([
    { title: "" },
    { title: "   " },
    {},
    { title: "x", status: "blocked" },
    { title: "x", priority: "urgent" },
  ])("відхиляє %j", (input) => {
    expect(createTaskSchema.safeParse(input).success).toBe(false);
  });

  it("зрозуміле повідомлення для порожньої назви", () => {
    const r = createTaskSchema.safeParse({ title: " " });
    expect(!r.success && r.error.issues[0].message).toBe("Назва обовʼязкова");
  });
});

describe("updateTaskSchema", () => {
  it("частковe оновлення", () => {
    expect(updateTaskSchema.parse({ status: "done" })).toEqual({ status: "done" });
  });
  it("порожнє оновлення і порожня назва відхиляються", () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
    expect(updateTaskSchema.safeParse({ title: "" }).success).toBe(false);
  });
});

describe("listQuerySchema", () => {
  it("дефолти і відхилення невідомого статусу", () => {
    expect(listQuerySchema.parse({})).toEqual({ sort: "createdAt", order: "desc" });
    expect(listQuerySchema.safeParse({ status: "x" }).success).toBe(false);
  });
});
