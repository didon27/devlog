import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { TaskError } from "./repository";

/** Єдина форма помилки API: { error, details? }. */
export function errorResponse(e: unknown) {
  if (e instanceof ZodError) {
    const details = e.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
    return NextResponse.json(
      { error: details[0]?.message ?? "Невалідні дані", details },
      { status: 400 },
    );
  }
  if (e instanceof TaskError) {
    return NextResponse.json({ error: e.message }, { status: e.code === "not_found" ? 404 : 400 });
  }
  console.error(e);
  return NextResponse.json({ error: "Внутрішня помилка сервера" }, { status: 500 });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new TaskError("Тіло запиту має бути валідним JSON", "invalid");
  }
}

export function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new TaskError("Некоректний id", "invalid");
  return id;
}
