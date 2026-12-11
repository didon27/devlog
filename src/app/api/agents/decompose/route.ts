import { runDecompose } from "@/agents/decompose/run";
import { decomposeInput } from "@/agents/decompose/schema";
import { handleAgentRequest } from "@/agents/runtime/http";

export const dynamic = "force-dynamic";

/** Агент B: пропозиція підзадач. Нічого не пише в БД — запис через /api/apply після підтвердження. */
export async function POST(req: Request) {
  return handleAgentRequest(req, decomposeInput, (input) => runDecompose(input));
}
