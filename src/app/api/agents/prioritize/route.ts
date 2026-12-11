import { handleAgentRequest } from "@/agents/runtime/http";
import { runPrioritize } from "@/agents/prioritize";
import { prioritizeInput } from "@/agents/prioritize/schema";

export const dynamic = "force-dynamic";

/** Агент A: план на день. Нічого не пише в БД. */
export async function POST(req: Request) {
  return handleAgentRequest(req, prioritizeInput, (input) => runPrioritize(input));
}
