"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { MAX_INPUT, type TriageProposal } from "@/agents/triage/schema";
import { AgentButton } from "@/components/agents/shared/agent-button";
import { AgentStatus } from "@/components/agents/shared/agent-status";
import { AgentTrace } from "@/components/agents/shared/agent-trace";
import { ProposalDialog, type ProposalItem } from "@/components/agents/shared/proposal-dialog";
import { useAgentRun } from "@/components/agents/shared/use-agent-run";
import { NativeSelect } from "@/components/tasks/native-select";
import { Button } from "@/components/ui/button";
import { space } from "@/components/ui/spacing";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApplyAction } from "@/lib/tasks/apply";
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, type Priority } from "@/lib/tasks/constants";

type CreateAction = Extract<ApplyAction, { type: "create_task" }>;

const SKIP_LABEL = { noise: "не задача", duplicate: "вже є" } as const;

/** Агент D: розбір повідомлень зі Slack на нові задачі. Запис — лише через ProposalDialog після підтвердження. */
export function TriageAgent({ onChanged }: { onChanged?: () => void }) {
  const agent = useAgentRun<TriageProposal>("/api/agents/triage");
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [text, setText] = useState("");

  function close() {
    setOpen(false);
    // Під час запиту стан не скидаємо: відповідь покажеться, коли діалог відкриють знову.
    // Вставлений текст лишається (випадковий Escape не стирає його) — скидається лише після застосування.
    if (!agent.loading) agent.reset();
  }

  const res = agent.response;
  const proposal = res?.status === "ok" ? res.proposal : undefined;
  const ready = text.trim().length > 0 && !agent.loading;

  return (
    <>
      <AgentButton label="Inbox" onClick={() => setOpen(true)} />
      <Dialog open={open && !reviewing} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Розібрати inbox</DialogTitle>
            <DialogDescription>
              Вставте повідомлення зі Slack — агент запропонує нові задачі й відсіє шум і дублі.
            </DialogDescription>
          </DialogHeader>

          {!proposal && (
            <form
              className={cn("grid", space.section)}
              onSubmit={(e) => {
                e.preventDefault();
                if (ready) void agent.run({ text: text.trim() });
              }}
            >
              <Textarea
                aria-label="Повідомлення зі Slack"
                rows={8}
                maxLength={MAX_INPUT}
                value={text}
                disabled={agent.loading}
                onChange={(e) => setText(e.target.value)}
              />
              <DialogFooter>
                <Button type="submit" disabled={!ready}>
                  Розібрати
                </Button>
              </DialogFooter>
            </form>
          )}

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

          {proposal && (
            <div className={cn("grid text-sm", space.section)}>
              <p>{proposal.summary}</p>
              {proposal.creates.length === 0 && (
                <p className="text-muted-foreground">Нових задач немає.</p>
              )}
              <Skipped proposal={proposal} />
              <AgentTrace steps={res!.trace} />
              <DialogFooter>
                <Button variant="ghost" onClick={() => agent.reset()}>
                  Змінити текст
                </Button>
                {proposal.creates.length > 0 && (
                  <Button onClick={() => setReviewing(true)}>
                    Вибрати задачі ({proposal.creates.length})
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}

          {res && res.status !== "ok" && <AgentStatus response={res} />}
        </DialogContent>
      </Dialog>

      {proposal && (
        <ProposalDialog
          open={reviewing}
          title="Створити задачі"
          description="Зніміть зайве й відредагуйте перед створенням."
          items={proposal.creates.map(
            (c, i) =>
              ({
                key: `${i}:${c.title}`,
                action: {
                  type: "create_task",
                  task: {
                    title: c.title,
                    description: c.description,
                    priority: c.priority,
                    status: "todo",
                  },
                },
                render: (action, edit) => (
                  <TaskEditor action={action as CreateAction} edit={edit} source={c.source} />
                ),
              }) satisfies ProposalItem,
          )}
          onClose={() => setReviewing(false)}
          onApplied={() => {
            setReviewing(false);
            close();
            setText("");
            onChanged?.();
          }}
        />
      )}
    </>
  );
}

/** Пропущені пункти і прибрані дублі — лише для перегляду. */
function Skipped({ proposal }: { proposal: TriageProposal }) {
  const count = proposal.skipped.length + proposal.removedDuplicates.length;
  if (count === 0) return null;
  return (
    <div className={cn("grid", space.stack)}>
      <p className="font-medium">Пропущено ({count})</p>
      <ul className="list-disc pl-5 text-muted-foreground">
        {proposal.skipped.map((s, i) => (
          <li key={`s${i}`} className="break-words">
            «{s.source}» — {SKIP_LABEL[s.reason]}
            {s.duplicate &&
              `: #${s.duplicate.taskId} «${s.duplicate.title}» (${STATUS_LABEL[s.duplicate.status]})`}
            . {s.note}
          </li>
        ))}
        {proposal.removedDuplicates.map((d, i) => (
          <li key={`d${i}`} className="break-words">
            «{d.title}» — прибрано дубль
            {d.existing
              ? `: вже є #${d.existing.taskId} «${d.existing.title}» (${STATUS_LABEL[d.existing.status]})`
              : ": повтор у пропозиції"}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TaskEditor({
  action,
  edit,
  source,
}: {
  action: CreateAction;
  edit: (next: ApplyAction) => void;
  source: string;
}) {
  const t = action.task;
  const set = (patch: Partial<CreateAction["task"]>) =>
    edit({ ...action, task: { ...t, ...patch } });
  return (
    <div className={cn("grid", space.group)}>
      <div className={cn("flex", space.group)}>
        <Input
          aria-label="Назва задачі"
          maxLength={200}
          value={t.title}
          onChange={(e) => set({ title: e.target.value })}
        />
        <NativeSelect
          aria-label="Пріоритет"
          value={t.priority}
          onChange={(e) => set({ priority: e.target.value as Priority })}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </option>
          ))}
        </NativeSelect>
      </div>
      <Textarea
        aria-label="Опис задачі"
        rows={2}
        maxLength={2000}
        value={t.description}
        onChange={(e) => set({ description: e.target.value })}
      />
      <p className="break-words text-xs text-muted-foreground">Зі Slack: «{source}»</p>
    </div>
  );
}
