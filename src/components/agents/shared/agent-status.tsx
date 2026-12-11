import type { AgentResponse } from "@/agents/runtime/types";
import { AgentTrace } from "./agent-trace";
import { NoKeyNotice } from "./no-key-notice";

/** Стан запуску, крім успіху й уточнення (їх рендерить сам агент), + трейс. */
export function AgentStatus({ response }: { response: AgentResponse<unknown> }) {
  return (
    <div className="grid gap-2">
      {response.status === "no_key" && <NoKeyNotice />}
      {response.status === "error" && (
        <p role="alert" className="text-sm text-destructive">
          {response.error?.message ?? "Помилка агента"}
        </p>
      )}
      {response.status === "iteration_limit" && (
        <p role="alert" className="text-sm text-destructive">
          Агент не вклався в ліміт кроків і не дав результату. Спробуйте ще раз.
        </p>
      )}
      <AgentTrace steps={response.trace} />
    </div>
  );
}
