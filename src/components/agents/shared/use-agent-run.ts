"use client";

import { useCallback, useRef, useState } from "react";
import type { AgentResponse } from "@/agents/runtime/types";

type State<T> = { loading: boolean; response: AgentResponse<T> | null; error: string | null };

/** Запуск агентного endpoint-а. Відповідь — спільна форма AgentResponse. */
export function useAgentRun<T>(url: string) {
  const [state, setState] = useState<State<T>>({ loading: false, response: null, error: null });
  const inFlight = useRef(false);

  const run = useCallback(
    async (body: unknown) => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setState({ loading: true, response: null, error: null });
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error ?? "Помилка запиту");
        setState({ loading: false, response: json as AgentResponse<T>, error: null });
        return json as AgentResponse<T>;
      } catch (e) {
        setState({
          loading: false,
          response: null,
          error: e instanceof Error ? e.message : "Помилка",
        });
        return null;
      } finally {
        inFlight.current = false;
      }
    },
    [url],
  );

  const reset = useCallback(() => setState({ loading: false, response: null, error: null }), []);
  return { ...state, run, reset };
}
