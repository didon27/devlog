import { handleAgentRequest } from "@/agents/runtime/http";
import { runTriage } from "@/agents/triage/run";
import { triageInput } from "@/agents/triage/schema";

export const dynamic = "force-dynamic";

/** Агент D: розбір сирих повідомлень. Нічого не пише в БД — запис через /api/apply після підтвердження. */
export async function POST(req: Request) {
  return handleAgentRequest(req, triageInput, (input) => runTriage(input));
}
