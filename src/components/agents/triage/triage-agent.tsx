"use client";

import { Inbox } from "lucide-react";
import { AgentButton } from "@/components/agents/shared/agent-button";

/** Заглушка агента D (triage inbox). Замінюється у фазі 4. */
export function TriageAgent({ onChanged }: { onChanged?: () => void }) {
  void onChanged;
  return <AgentButton label="Inbox" icon={Inbox} comingSoon />;
}
