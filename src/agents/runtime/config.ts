import type { AgentAvailability } from "./types";

export const MODELS = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
} as const;

/** Env-змінна агента необовʼязкова: порожня або відсутня → дефолт агента. */
export function resolveModel(envVar: string, fallback: string): string {
  return process.env[envVar]?.trim() || fallback;
}

export function isMock(): boolean {
  return process.env.LLM_MOCK === "true";
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

export function getAvailability(): AgentAvailability {
  return { hasKey: hasApiKey(), mock: isMock() };
}
