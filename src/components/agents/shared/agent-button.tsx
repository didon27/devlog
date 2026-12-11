"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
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
 * Кнопка агента: завжди з підписом і значком ✦ (AI), щоб агентні дії відрізнялись від звичайних.
 * Без ключа (і без mock) показує, що ключа немає, замість запуску.
 * comingSoon — заглушка до реалізації агента (фаза 4 замінює свою).
 */
export function AgentButton({
  label,
  context,
  onClick,
  comingSoon,
}: {
  label: string;
  /** Для чого кнопка (напр. назва задачі в рядку): розрізняє однакові кнопки для скрінрідера. */
  context?: string;
  onClick?: () => void;
  comingSoon?: boolean;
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
        aria-label={context ? `${label}: ${context}` : undefined}
        title={comingSoon ? `${label} (скоро)` : undefined}
        onClick={handleClick}
      >
        <Sparkles className="text-violet-500" aria-hidden />
        {label}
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
