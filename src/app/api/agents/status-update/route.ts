import { handleAgentRequest } from "@/agents/runtime/http";
import { runStatusUpdate } from "@/agents/status-update/run";
import { statusUpdateInput } from "@/agents/status-update/schema";

export const dynamic = "force-dynamic";

/** Агент C: текст статус-апдейту. Нічого не пише в БД — користувач копіює текст. */
export async function POST(req: Request) {
  return handleAgentRequest(req, statusUpdateInput, (input) => runStatusUpdate(input));
}
