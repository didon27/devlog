"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import {
  AUDIENCE_LABEL,
  AUDIENCES,
  NOTES_MAX,
  STATE_LABEL,
  type Audience,
  type StatusUpdateProposal,
} from "@/agents/status-update/schema";
import { AgentButton } from "@/components/agents/shared/agent-button";
import { AgentStatus } from "@/components/agents/shared/agent-status";
import { AgentTrace } from "@/components/agents/shared/agent-trace";
import { useAgentRun } from "@/components/agents/shared/use-agent-run";
import { NativeSelect } from "@/components/tasks/native-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { space } from "@/components/ui/spacing";
import { Textarea } from "@/components/ui/textarea";
import type { Task } from "@/db/schema";
import { cn } from "@/lib/utils";

/** Агент C: текст статус-апдейту для Slack. Нічого не пише в БД — користувач копіює текст. */
export function StatusUpdateAgent({ task }: { task: Task }) {
  const agent = useAgentRun<StatusUpdateProposal>("/api/agents/status-update");
  const [open, setOpen] = useState(false);
  const [audience, setAudience] = useState<Audience>("team");
  const [notes, setNotes] = useState("");
  /** Номер запуску: результат перемонтовується на кожен запуск, навіть з тією самою відповіддю. */
  const [runId, setRunId] = useState(0);
  /** round 1 — запуск у відповідь на запит нотаток (ліміт запитів — на сервері). */
  function write(round: number) {
    setRunId((n) => n + 1);
    void agent.run({ taskId: task.id, audience, notes: notes.trim() || null, round });
  }

  function close() {
    setOpen(false);
    if (!agent.loading) {
      agent.reset();
      setNotes("");
    }
  }

  const res = agent.response;
  const proposal = res?.status === "ok" ? res.proposal : undefined;
  const asking = res?.status === "needs_clarification";

  return (
    <>
      <AgentButton label="Статус-апдейт" context={task.title} onClick={() => setOpen(true)} />
      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Статус-апдейт</DialogTitle>
            <DialogDescription className="break-words">«{task.title}»</DialogDescription>
          </DialogHeader>

          <form
            className={cn("grid", space.section)}
            onSubmit={(e) => {
              e.preventDefault();
              if (!agent.loading) write(asking ? 1 : 0);
            }}
          >
            {asking && (
              <div className={cn("grid text-sm", space.stack)} role="status">
                <p className="text-muted-foreground">Агенту бракує фактів. Допишіть нотатки:</p>
                <ul className="list-disc pl-5">
                  {(res.questions ?? []).map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className={cn("grid", space.field)}>
              <Label htmlFor={`su-audience-${task.id}`}>Аудиторія</Label>
              <NativeSelect
                id={`su-audience-${task.id}`}
                value={audience}
                disabled={agent.loading}
                onChange={(e) => setAudience(e.target.value as Audience)}
              >
                {AUDIENCES.map((a) => (
                  <option key={a} value={a}>
                    {AUDIENCE_LABEL[a]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className={cn("grid", space.field)}>
              <Label htmlFor={`su-notes-${task.id}`}>
                Нотатки{" "}
                {asking ? "" : <span className="text-muted-foreground">(необовʼязково)</span>}
              </Label>
              <Textarea
                id={`su-notes-${task.id}`}
                rows={3}
                maxLength={NOTES_MAX}
                placeholder="Що зроблено, що заважає, що далі"
                value={notes}
                disabled={agent.loading}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            {asking && <AgentTrace steps={res.trace} />}
            <div className="flex justify-end">
              <Button type="submit" disabled={agent.loading || (asking && !notes.trim())}>
                {asking ? "Продовжити" : proposal ? "Написати заново" : "Написати"}
              </Button>
            </div>
          </form>

          {agent.loading && (
            <p
              role="status"
              className={cn("flex items-center text-sm text-muted-foreground", space.group)}
            >
              <Loader2 className="size-4 animate-spin" /> Агент думає…
            </p>
          )}
          {agent.error && (
            <p role="alert" className="text-sm text-destructive">
              {agent.error}
            </p>
          )}

          {proposal && <Result key={runId} proposal={proposal} trace={res!.trace} />}

          {res && res.status !== "ok" && !asking && <AgentStatus response={res} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function Result({
  proposal,
  trace,
}: {
  proposal: StatusUpdateProposal;
  trace: Parameters<typeof AgentTrace>[0]["steps"];
}) {
  const [text, setText] = useState(proposal.message);
  const [copied, setCopied] = useState<"idle" | "ok" | "failed">("idle");

  async function copy() {
    try {
      // Поза secure context (http не з localhost) navigator.clipboard відсутній — це теж помилка.
      await navigator.clipboard.writeText(text);
      setCopied("ok");
      setTimeout(() => setCopied("idle"), 1500);
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className={cn("grid text-sm", space.section)}>
      <div className={cn("flex items-center", space.group)}>
        <Badge variant={proposal.state === "blocked" ? "destructive" : "secondary"}>
          {STATE_LABEL[proposal.state]}
        </Badge>
        <span className="text-muted-foreground">для: {AUDIENCE_LABEL[proposal.audience]}</span>
      </div>
      <div className={cn("grid", space.field)}>
        <Label htmlFor={`su-message-${proposal.taskId}`}>Повідомлення</Label>
        <Textarea
          id={`su-message-${proposal.taskId}`}
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className={cn("flex items-center", space.group)}>
          <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
            {copied === "ok" ? <Check /> : <Copy />} {copied === "ok" ? "Скопійовано" : "Копіювати"}
          </Button>
          {copied === "failed" && (
            <span role="alert" className="text-destructive">
              Не вдалося скопіювати — виділіть текст вручну.
            </span>
          )}
        </div>
      </div>
      {proposal.blockers.length > 0 && (
        <div className={cn("grid", space.stack)}>
          <p className="font-medium">Блокери</p>
          <ul className="list-disc pl-5">
            {proposal.blockers.map((b, i) => (
              <li key={i}>
                {b.text}
                {b.task && (
                  <span className="text-muted-foreground">
                    {" "}
                    — #{b.task.id} «{b.task.title}»
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {proposal.nextSteps.length > 0 && (
        <div className={cn("grid", space.stack)}>
          <p className="font-medium">Наступні кроки</p>
          <ul className="list-disc pl-5">
            {proposal.nextSteps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}
      <AgentTrace steps={trace} />
    </div>
  );
}
