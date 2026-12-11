"use client";

import { createContext, useContext } from "react";
import type { AgentAvailability } from "@/agents/runtime/types";

const AvailabilityContext = createContext<AgentAvailability>({ hasKey: false, mock: false });

/** Сторінка читає env на сервері й передає сюди; кнопки агентів беруть звідси. */
export function AgentAvailabilityProvider({
  value,
  children,
}: {
  value: AgentAvailability;
  children: React.ReactNode;
}) {
  return <AvailabilityContext.Provider value={value}>{children}</AvailabilityContext.Provider>;
}

export function useAgentAvailability() {
  const v = useContext(AvailabilityContext);
  return { ...v, available: v.hasKey || v.mock };
}
