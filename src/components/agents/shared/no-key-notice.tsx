import { cn } from "@/lib/utils";
import { space } from "@/components/ui/spacing";
import { KeyRound } from "lucide-react";

export function NoKeyNotice() {
  return (
    <div
      role="status"
      className={cn("flex rounded-lg border border-dashed text-sm", space.columns, space.card)}
    >
      <KeyRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div>
        <p className="font-medium">AI-агенти недоступні: немає ANTHROPIC_API_KEY</p>
        <p className="text-muted-foreground">
          Додайте ключ у <code>.env</code> і перезапустіть сервер (або <code>LLM_MOCK=true</code>{" "}
          для заготовлених відповідей). Трекер працює й без ключа.
        </p>
      </div>
    </div>
  );
}
