import type { TraceStep } from "@/agents/runtime/types";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<TraceStep["kind"], string> = {
  tool_call: "tool",
  tool_error: "помилка tool",
  final: "фінал",
  clarification: "уточнення",
  stop: "зупинка",
  error: "помилка",
  postprocess: "постобробка",
};

/** Кроки реального агентного циклу (будується рантаймом, не моделлю). */
export function AgentTrace({ steps }: { steps: TraceStep[] }) {
  if (steps.length === 0) return null;
  return (
    <details className="rounded-lg border p-2 text-xs">
      <summary className="cursor-pointer select-none text-muted-foreground">
        Кроки агента ({steps.length})
      </summary>
      <ol className="mt-2 grid gap-1">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-2">
            <span className="w-6 shrink-0 text-muted-foreground">#{s.iteration}</span>
            <span
              className={cn(
                "shrink-0 rounded px-1",
                s.kind === "error" || s.kind === "tool_error"
                  ? "bg-destructive/10 text-destructive"
                  : "bg-muted",
              )}
            >
              {KIND_LABEL[s.kind]}
              {s.tool ? `: ${s.tool}` : ""}
            </span>
            <span className="min-w-0 break-words">
              {s.input !== undefined && (
                <code className="text-muted-foreground">{JSON.stringify(s.input)} → </code>
              )}
              {s.summary}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
