"use client";

import { MessageSquareText } from "lucide-react";
import { AgentButton } from "@/components/agents/shared/agent-button";
import type { Task } from "@/db/schema";

/** Заглушка агента C (статус-апдейт). Замінюється у фазі 4. */
export function StatusUpdateAgent({ task }: { task: Task }) {
  void task;
  return <AgentButton label="Статус-апдейт" icon={MessageSquareText} comingSoon iconOnly />;
}
