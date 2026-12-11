import { ChevronDown } from "lucide-react";
import { space } from "@/components/ui/spacing";
import { cn } from "@/lib/utils";

/**
 * Нативний select (доступність і мобільні з коробки) з власною стрілкою:
 * системна стрілка прилипає до краю, тому `appearance-none` + іконка з відступом зі шкали.
 */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <span className="relative inline-flex shrink-0">
      <select
        className={cn(
          "h-8 w-full appearance-none rounded-lg border border-input bg-transparent text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50",
          space.selectField,
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground",
          space.selectIcon,
        )}
      />
    </span>
  );
}
