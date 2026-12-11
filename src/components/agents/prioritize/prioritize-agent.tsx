"use client";

import { useRef, useState } from "react";
import { ListOrdered, Loader2 } from "lucide-react";
import type { PrioritizePlan } from "@/agents/prioritize/schema";
import type { AgentResponse } from "@/agents/runtime/types";
import { AgentButton } from "@/components/agents/shared/agent-button";
import { AgentStatus } from "@/components/agents/shared/agent-status";
import { useAgentRun } from "@/components/agents/shared/use-agent-run";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PRIORITY_LABEL, STATUS_LABEL } from "@/lib/tasks/constants";

/** Агент A: «з чого почати день». Нічого не пише — лише показує план. */
/** «1 задачу», «2 задачі», «5 задач» — знахідний відмінок після числа. */
function tasksWord(n: number): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return "задачу";
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return "задачі";
  return "задач";
}

export function PrioritizeAgent() {
  const [open, setOpen] = useState(false);
  const [hours, setHours] = useState("");
  const { loading, error, run } = useAgentRun<PrioritizePlan>("/api/agents/prioritize");
  // Результат поточного відкриття діалогу; відповідь запуску з попереднього відкриття ігнорується.
  const [response, setResponse] = useState<AgentResponse<PrioritizePlan> | null>(null);
  const [failed, setFailed] = useState(false);
  const session = useRef(0);

  const hoursValue = hours.trim() === "" ? null : Number(hours.replace(",", "."));
  const hoursInvalid =
    hoursValue !== null && (!Number.isFinite(hoursValue) || hoursValue < 0.5 || hoursValue > 16);

  function start() {
    if (hoursInvalid || loading) return;
    const sid = session.current;
    setResponse(null);
    setFailed(false);
    void run({ hoursAvailable: hoursValue }).then((res) => {
      if (sid !== session.current) return;
      if (res) setResponse(res);
      else setFailed(true);
    });
  }

  const plan = response?.status === "ok" ? response.proposal : undefined;

  return (
    <>
      <AgentButton label="План дня" icon={ListOrdered} onClick={() => setOpen(true)} />
      <Dialog
        open={open}
        onOpenChange={(o) => {
          if (o) return setOpen(true);
          // Закрити можна й під час запиту: його відповідь уже не покажеться.
          session.current += 1;
          setOpen(false);
          setHours("");
          setResponse(null);
          setFailed(false);
        }}
      >
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>План дня</DialogTitle>
            <DialogDescription>
              Агент подивиться на бекліг і запропонує, з чого почати. Нічого не змінює.
            </DialogDescription>
          </DialogHeader>

          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              start();
            }}
          >
            <div className="grid flex-1 gap-1">
              <Label htmlFor="prioritize-hours">Скільки годин є сьогодні (необовʼязково)</Label>
              <Input
                id="prioritize-hours"
                inputMode="decimal"
                placeholder="напр. 6"
                value={hours}
                aria-invalid={hoursInvalid || undefined}
                onChange={(e) => setHours(e.target.value)}
                disabled={loading}
              />
            </div>
            <Button type="submit" disabled={loading || hoursInvalid}>
              {loading && <Loader2 className="animate-spin" />}
              {loading ? "Думаю…" : plan ? "Скласти знову" : "Скласти план"}
            </Button>
          </form>
          {hoursInvalid && (
            <p role="alert" className="text-sm text-destructive">
              Вкажіть від 0.5 до 16 годин або залиште поле порожнім.
            </p>
          )}

          {failed && (
            <p role="alert" className="text-sm text-destructive">
              {error ?? "Помилка запиту"}
            </p>
          )}

          {plan && (
            <div className="grid max-h-[55vh] gap-3 overflow-y-auto">
              {plan.items.length > 0 && (
                <ol className="grid gap-2">
                  {plan.items.map((item, i) => (
                    <li key={item.taskId} className="flex gap-3 rounded-lg border p-2">
                      <span className="w-5 shrink-0 text-right font-medium tabular-nums">
                        {i + 1}.
                      </span>
                      <div className="grid min-w-0 flex-1 gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-medium break-words">{item.title}</span>
                          <Badge variant="outline">{STATUS_LABEL[item.status]}</Badge>
                          <Badge variant={item.priority === "high" ? "destructive" : "secondary"}>
                            {PRIORITY_LABEL[item.priority]}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{item.reason}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
              {plan.deletedCount > 0 && (
                <p role="status" className="text-sm text-muted-foreground">
                  {plan.items.length === 0
                    ? `Усі задачі з плану (${plan.deletedCount}) вже видалено — запустіть агента ще раз.`
                    : `${plan.deletedCount} ${tasksWord(plan.deletedCount)} з плану вже видалено — пояснення нижче може їх згадувати.`}
                </p>
              )}
              <p className="text-sm">
                <span className="font-medium">Логіка: </span>
                {plan.summary}
              </p>
            </div>
          )}

          {response && <AgentStatus response={response} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
