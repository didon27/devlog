"use client";

import { AgentButton } from "@/components/agents/shared/agent-button";
import type { Task } from "@/db/schema";

/** Заглушка агента C (статус-апдейт). Замінюється у фазі 4. */
export function StatusUpdateAgent({ task }: { task: Task }) {
  return <AgentButton label="Статус-апдейт" context={task.title} comingSoon />;
}
