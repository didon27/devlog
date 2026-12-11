"use client";

import { cn } from "@/lib/utils";
import { space } from "@/components/ui/spacing";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ApplyAction } from "@/lib/tasks/apply";

export type ProposalItem = {
  key: string;
  action: ApplyAction;
  /** Як показати пункт; edit — змінити дію перед застосуванням (необовʼязково). */
  render: (action: ApplyAction, edit: (next: ApplyAction) => void) => React.ReactNode;
};

/**
 * Підтвердження пропозицій агента: користувач вибирає (і може змінити) пункти,
 * запис — лише через /api/apply однією транзакцією після натискання «Застосувати».
 */
export function ProposalDialog({
  open,
  title,
  description,
  items,
  onClose,
  onApplied,
}: {
  open: boolean;
  title: string;
  description?: string;
  items: ProposalItem[];
  onClose: () => void;
  onApplied: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        {open && (
          <Body
            key={items.map((i) => i.key).join("|")}
            title={title}
            description={description}
            items={items}
            onClose={onClose}
            onApplied={onApplied}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Body({
  title,
  description,
  items,
  onClose,
  onApplied,
}: Omit<Parameters<typeof ProposalDialog>[0], "open">) {
  const [actions, setActions] = useState(() => new Map(items.map((i) => [i.key, i.action])));
  const [selected, setSelected] = useState(() => new Set(items.map((i) => i.key)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply() {
    if (busy) return;
    const chosen = items.filter((i) => selected.has(i.key)).map((i) => actions.get(i.key)!);
    if (chosen.length === 0) return setError("Нічого не вибрано");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actions: chosen }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Не вдалося застосувати");
      onApplied();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("grid", space.section)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      <ul className={cn("grid max-h-[60vh] overflow-y-auto", space.group)}>
        {items.map((item) => (
          <li key={item.key} className={cn("flex rounded-lg border", space.columns, space.card)}>
            <input
              type="checkbox"
              aria-label="Застосувати пункт"
              className="mt-1"
              checked={selected.has(item.key)}
              onChange={(e) => {
                const next = new Set(selected);
                if (e.target.checked) next.add(item.key);
                else next.delete(item.key);
                setSelected(next);
              }}
            />
            <div className="min-w-0 flex-1">
              {item.render(actions.get(item.key)!, (next) =>
                setActions(new Map(actions).set(item.key, next)),
              )}
            </div>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          Скасувати
        </Button>
        <Button onClick={apply} disabled={busy || selected.size === 0}>
          Застосувати ({selected.size})
        </Button>
      </DialogFooter>
    </div>
  );
}
