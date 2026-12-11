"use client";

import { ListOrdered } from "lucide-react";
import { AgentButton } from "@/components/agents/shared/agent-button";

/** Заглушка агента A (пріоритизація). Замінюється у фазі 3. */
export function PrioritizeAgent() {
  return <AgentButton label="План дня" icon={ListOrdered} comingSoon />;
}
