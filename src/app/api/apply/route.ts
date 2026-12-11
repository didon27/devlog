import { NextResponse } from "next/server";
import { applyActions, applyRequestSchema } from "@/lib/tasks/apply";
import { errorResponse, readJson } from "@/lib/tasks/http";

export const dynamic = "force-dynamic";

/** Застосування підтверджених користувачем пропозицій агентів — одна транзакція. */
export async function POST(req: Request) {
  try {
    const { actions } = applyRequestSchema.parse(await readJson(req));
    return NextResponse.json({ results: applyActions(actions) });
  } catch (e) {
    return errorResponse(e);
  }
}
