// Спільні типи рантайму агентів. Без імпортів БД/SDK-клієнта: безпечно для клієнтського бандла.

export const AGENT_STATUSES = [
  "ok",
  "needs_clarification",
  "iteration_limit",
  "error",
  "no_key",
] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

/** Стандартні коди рантайму; агенти можуть додавати власні (AgentError + errorMessages). */
export type StandardErrorCode =
  | "invalid_output"
  | "unknown_task_id"
  | "max_tokens"
  | "refusal"
  | "context_exceeded"
  | "unexpected_stop"
  | "api_error"
  | "no_mock"
  | "mock_exhausted"
  | "internal";
export type AgentErrorCode = StandardErrorCode | (string & {});

export type TraceStep = {
  iteration: number;
  kind:
    | "tool_call"
    | "tool_error"
    | "final"
    | "clarification"
    | "stop"
    | "error"
    /** Постобробка агента після циклу (не крок моделі): напр. прибраний пункт пропозиції. */
    | "postprocess";
  /** Короткий опис кроку для UI. */
  summary: string;
  tool?: string;
  /** Валідовані аргументи tool. */
  input?: unknown;
  stopReason?: string;
};

/** Спільна форма відповіді всіх агентних endpoint-ів. */
export type AgentResponse<T> = {
  status: AgentStatus;
  proposal?: T;
  questions?: string[];
  error?: { code: AgentErrorCode; message: string };
  trace: TraceStep[];
};

export type AgentAvailability = { hasKey: boolean; mock: boolean };
