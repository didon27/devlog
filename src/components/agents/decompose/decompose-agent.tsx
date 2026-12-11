"use client";

import { Split } from "lucide-react";
import { AgentButton } from "@/components/agents/shared/agent-button";
import type { Task } from "@/db/schema";

/** Заглушка агента B (декомпозиція). Замінюється у фазі 3. */
export function DecomposeAgent({ task, onChanged }: { task: Task; onChanged?: () => void }) {
  void task;
  void onChanged;
  return <AgentButton label="Розбити на підзадачі" icon={Split} comingSoon iconOnly />;
}
