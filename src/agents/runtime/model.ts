import Anthropic from "@anthropic-ai/sdk";

/** Єдина точка виклику моделі. Mock підміняє лише її — цикл, валідація і fallback-и ті самі. */
export type CallModel = (
  params: Anthropic.MessageCreateParamsNonStreaming,
) => Promise<Anthropic.Message>;

/** Mock-сценарій закінчився раніше, ніж цикл — помилка сценарію, а не API. */
export class MockExhaustedError extends Error {
  constructor() {
    super("Mock-сценарій вичерпано: модель викликано більше разів, ніж заготовлено");
  }
}

let client: Anthropic | null = null;

/** Таймаут одного запиту; один повтор SDK — щоб запуск агента не висів десятки хвилин. */
const REQUEST_TIMEOUT_MS = 300_000;

/**
 * Лінивий клієнт: створюється при першому реальному виклику, не на рівні модуля.
 * Стрімінг + finalMessage(): SDK відхиляє не-стрімінгові запити з великим max_tokens.
 */
export const realCallModel: CallModel = (params) => {
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
  return client.messages.stream(params).finalMessage();
};

/** Відповіді моделі по черзі; закінчились — помилка (сценарій неповний). */
export function scriptedCallModel(script: Anthropic.Message[]): CallModel & {
  calls: Anthropic.MessageCreateParamsNonStreaming[];
} {
  const queue = [...script];
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const fn = async (params: Anthropic.MessageCreateParamsNonStreaming) => {
    // Знімок messages: цикл далі дописує в той самий масив.
    calls.push({ ...params, messages: [...params.messages] });
    const next = queue.shift();
    if (!next) throw new MockExhaustedError();
    return next;
  };
  return Object.assign(fn, { calls });
}

// --- Будівники заготовлених відповідей (mock-сценарії агентів і евали) ---

let seq = 0;
function message(
  content: Anthropic.ContentBlock[],
  stop_reason: Anthropic.StopReason,
): Anthropic.Message {
  seq += 1;
  return {
    id: `msg_mock_${seq}`,
    type: "message",
    role: "assistant",
    model: "mock",
    content,
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 0, output_tokens: 0 },
  } as unknown as Anthropic.Message;
}

const text = (t: string) => ({ type: "text", text: t, citations: null }) as Anthropic.TextBlock;

export const mock = {
  /** Виклик одного або кількох tools. */
  toolUse(...calls: { name: string; input: unknown }[]): Anthropic.Message {
    return message(
      calls.map(
        (c, i) =>
          ({
            type: "tool_use",
            id: `toolu_mock_${seq + 1}_${i}`,
            name: c.name,
            input: c.input,
          }) as Anthropic.ToolUseBlock,
      ),
      "tool_use",
    );
  },
  /** Фінальна відповідь: обʼєкт серіалізується в JSON, рядок передається як є (для невалідного JSON). */
  final(output: unknown): Anthropic.Message {
    return message(
      [text(typeof output === "string" ? output : JSON.stringify(output))],
      "end_turn",
    );
  },
  stop(stopReason: Anthropic.StopReason, partialText = ""): Anthropic.Message {
    return message(partialText ? [text(partialText)] : [], stopReason);
  },
};
