import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb } from "@/db";
import { POST } from "./route";

const req = (body: unknown) =>
  new Request("http://x/api/agents/prioritize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

beforeEach(() => {
  (globalThis as unknown as { __devlogDb: unknown }).__devlogDb = createDb(":memory:");
});
afterEach(() => vi.unstubAllEnvs());

describe("POST /api/agents/prioritize", () => {
  it("невалідна кількість годин → 400", async () => {
    const res = await POST(req({ hoursAvailable: 100 }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("Не більше 16 годин");
  });

  it("битий JSON → 400", async () => {
    expect((await POST(req("{bad"))).status).toBe(400);
  });

  it("порожнє тіло-обʼєкт у mock-режимі → 200, спільна форма відповіді", async () => {
    vi.stubEnv("LLM_MOCK", "true");
    const res = await POST(req({}));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("ok");
    expect(json.proposal.items).toEqual([]);
    expect(Array.isArray(json.trace)).toBe(true);
  });
});
