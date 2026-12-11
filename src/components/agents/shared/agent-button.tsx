"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAgentAvailability } from "./availability";
import { NoKeyNotice } from "./no-key-notice";

/**
 * Кнопка агента. Без ключа (і без mock) показує, що ключа немає, замість запуску.
 * comingSoon — заглушка до реалізації агента (фази 3–4 замінюють свою).
 */
export function AgentButton({
  label,
  icon: Icon,
  onClick,
  comingSoon,
  iconOnly,
}: {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  comingSoon?: boolean;
  iconOnly?: boolean;
}) {
  const { available } = useAgentAvailability();
  const [notice, setNotice] = useState<"no_key" | "soon" | null>(null);

  function handleClick() {
    if (!available) return setNotice("no_key");
    if (comingSoon) return setNotice("soon");
    onClick?.();
  }

  return (
    <>
      <Button
        variant="outline"
        size={iconOnly ? "icon" : "sm"}
        aria-label={label}
        title={comingSoon ? `${label} (скоро)` : label}
        onClick={handleClick}
      >
        <Icon />
        {!iconOnly && label}
      </Button>
      <Dialog open={notice !== null} onOpenChange={(open) => !open && setNotice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            {notice === "soon" && (
              <DialogDescription>Агент ще в роботі — скоро зʼявиться.</DialogDescription>
            )}
          </DialogHeader>
          {notice === "no_key" && <NoKeyNotice />}
        </DialogContent>
      </Dialog>
    </>
  );
}
