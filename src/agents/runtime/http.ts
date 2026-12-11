import { NextResponse } from "next/server";
import type { z } from "zod";
import type { AgentResponse } from "./types";

/**
 * Обгортка агентного endpoint-а: невалідний вхід → 400, інакше 200 зі спільною формою відповіді
 * (статус запуску в тілі). Endpoint нічого не пише в БД.
 */
export async function handleAgentRequest<I, O>(
  req: Request,
  inputSchema: z.ZodType<I>,
  run: (input: I) => Promise<AgentResponse<O>>,
) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Тіло запиту має бути валідним JSON" }, { status: 400 });
  }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Невалідні дані" },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json(await run(parsed.data));
  } catch (e) {
    console.error(e);
    const res: AgentResponse<O> = {
      status: "error",
      error: { code: "internal", message: "Внутрішня помилка агента." },
      // runAgent сам не кидає (повертає трейс); сюди потрапляє лише помилка обгортки агента.
      trace: [],
    };
    return NextResponse.json(res);
  }
}
