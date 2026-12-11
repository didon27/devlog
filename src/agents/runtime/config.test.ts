import { afterEach, describe, expect, it, vi } from "vitest";
import { getAvailability, resolveModel } from "./config";

afterEach(() => vi.unstubAllEnvs());

describe("config", () => {
  it("модель: env або дефолт; порожня змінна = дефолт", () => {
    vi.stubEnv("MODEL_X", "");
    expect(resolveModel("MODEL_X", "claude-opus-5-5")).toBe("claude-opus-5-5");
    vi.stubEnv("MODEL_X", " claude-haiku-5-5 ");
    expect(resolveModel("MODEL_X", "claude-opus-5-5")).toBe("claude-haiku-5-5");
  });

  it("доступність: ключ і mock", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("LLM_MOCK", "true");
    expect(getAvailability()).toEqual({ hasKey: false, mock: true });
  });
});
