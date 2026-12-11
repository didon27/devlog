import { beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { GET as listGet, POST } from "./route";
import { DELETE, GET as getOne, PATCH } from "./[id]/route";

const json = (body: unknown) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: typeof body === "string" ? body : JSON.stringify(body),
});
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  (globalThis as unknown as { __devlogDb: unknown }).__devlogDb = createDb(":memory:");
});

describe("API задач: помилки", () => {
  it("POST з порожньою назвою → 400 із зрозумілим повідомленням", async () => {
    const res = await POST(new Request("http://x/api/tasks", json({ title: "  " })));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Назва обовʼязкова");
  });

  it("POST з битим JSON → 400", async () => {
    const res = await POST(new Request("http://x/api/tasks", json("{bad")));
    expect(res.status).toBe(400);
  });

  it("GET зі статусом, якого не існує → 400", async () => {
    const res = await listGet(new Request("http://x/api/tasks?status=blocked"));
    expect(res.status).toBe(400);
  });

  it("GET/PATCH/DELETE неіснуючої задачі → 404", async () => {
    expect((await getOne(new Request("http://x"), ctx("999"))).status).toBe(404);
    const patch = await PATCH(
      new Request("http://x", { ...json({ title: "x" }), method: "PATCH" }),
      ctx("999"),
    );
    expect(patch.status).toBe(404);
    expect((await DELETE(new Request("http://x", { method: "DELETE" }), ctx("999"))).status).toBe(
      404,
    );
  });

  it("некоректний id → 400, порожній PATCH → 400", async () => {
    expect((await getOne(new Request("http://x"), ctx("abc"))).status).toBe(400);
    const created = await (
      await POST(new Request("http://x/api/tasks", json({ title: "A" })))
    ).json();
    const res = await PATCH(
      new Request("http://x", { ...json({}), method: "PATCH" }),
      ctx(String(created.task.id)),
    );
    expect(res.status).toBe(400);
  });

  it("батько-підзадача (другий рівень) → 400", async () => {
    const p = await (await POST(new Request("http://x", json({ title: "P" })))).json();
    const c = await (
      await POST(new Request("http://x", json({ title: "c", parentId: p.task.id })))
    ).json();
    const res = await POST(new Request("http://x", json({ title: "gc", parentId: c.task.id })));
    expect(res.status).toBe(400);
  });
});
