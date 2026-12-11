"use client";

import { AgentButton } from "@/components/agents/shared/agent-button";

/** Заглушка агента D (triage inbox). Замінюється у фазі 4. */
export function TriageAgent({ onChanged }: { onChanged?: () => void }) {
  void onChanged;
  return <AgentButton label="Inbox" comingSoon />;
}
