"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { DecomposeProposal, QA } from "@/agents/decompose/schema";
import { MAX_CLARIFICATION_ROUNDS } from "@/agents/decompose/schema";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Task } from "@/db/schema";
import type { ApplyAction } from "@/lib/tasks/apply";
import { PRIORITIES, PRIORITY_LABEL, STATUS_LABEL, type Priority } from "@/lib/tasks/constants";

type CreateAction = Extract<ApplyAction, { type: "create_task" }>;

/** Агент B: розбиття задачі на підзадачі. Запис — лише через ProposalDialog після підтвердження. */
export function DecomposeAgent({ task, onChanged }: { task: Task; onChanged?: () => void }) {
  const agent = useAgentRun<DecomposeProposal>("/api/agents/decompose");
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [rounds, setRounds] = useState<QA[][]>([]);
  /** Відповіді раунду, запит якого не вдався: показуємо форму знову, нічого не губимо. */
  const [retry, setRetry] = useState<QA[] | null>(null);

  function start() {
    setOpen(true);
    // Запит ще йде (діалог закрили під час нього) — просто показуємо його, а не стартуємо новий:
    // спільний хук ігнорує новий запуск, поки триває попередній.
    if (agent.loading) return;
    setRounds([]);
    setRetry(null);
    void agent.run({ taskId: task.id, clarifications: [] });
  }

  async function answer(qa: QA[]) {
    const prev = rounds;
    const next = [...prev, qa];
    setRounds(next);
    setRetry(null);
    const res = await agent.run({ taskId: task.id, clarifications: next });
    if (!res) {
      setRounds(prev);
      setRetry(qa);
    }
  }

  function close() {
    setOpen(false);
    // Під час запиту стан не скидаємо: відповідь лишиться привʼязаною до своїх раундів.
    if (!agent.loading) agent.reset();
  }

  const res = agent.response;
  const proposal = res?.status === "ok" ? res.proposal : undefined;

  return (
    <>
      <AgentButton label="Розбити" context={task.title} onClick={start} />
      <Dialog open={open && !reviewing} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Розбити на підзадачі</DialogTitle>
            <DialogDescription className="break-words">«{task.title}»</DialogDescription>
          </DialogHeader>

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

          {res?.status === "needs_clarification" && (
            <Clarification
              key={rounds.length}
              questions={res.questions ?? []}
              round={rounds.length + 1}
              onSubmit={(qa) => void answer(qa)}
              trace={res.trace}
            />
          )}
          {retry && !agent.loading && (
            <Clarification
              key={`retry-${rounds.length}`}
              questions={retry.map((r) => r.question)}
              initialAnswers={retry.map((r) => r.answer)}
              round={rounds.length + 1}
              onSubmit={(qa) => void answer(qa)}
              trace={[]}
            />
          )}

          {proposal && (
            <div className={cn("grid text-sm", space.section)}>
              <p>{proposal.rationale}</p>
              {proposal.existing.length > 0 && (
                <div className={cn("grid", space.stack)}>
                  <p className="font-medium">Вже є</p>
                  <ul className="list-disc pl-5 text-muted-foreground">
                    {proposal.existing.map((e) => (
                      <li key={e.taskId}>
                        #{e.taskId} «{e.title}» ({STATUS_LABEL[e.status]}) — {e.note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {proposal.removedDuplicates.length > 0 && (
                <p className="text-muted-foreground">
                  Прибрано дублі:{" "}
                  {proposal.removedDuplicates
                    .map(
                      (d) =>
                        `«${d.title}» (${d.reason === "existing_subtask" ? "вже є підзадача" : "повтор у пропозиції"})`,
                    )
                    .join(", ")}
                </p>
              )}
              {proposal.subtasks.length === 0 && (
                <p className="text-muted-foreground">Нових підзадач агент не пропонує.</p>
              )}
              <AgentTrace steps={res!.trace} />
              <DialogFooter>
                <Button variant="ghost" onClick={close}>
                  Закрити
                </Button>
                {proposal.subtasks.length > 0 && (
                  <Button onClick={() => setReviewing(true)}>
                    Вибрати підзадачі ({proposal.subtasks.length})
                  </Button>
                )}
              </DialogFooter>
            </div>
          )}

          {res && res.status !== "ok" && res.status !== "needs_clarification" && (
            <AgentStatus response={res} />
          )}
        </DialogContent>
      </Dialog>

      {proposal && (
        <ProposalDialog
          open={reviewing}
          title="Створити підзадачі"
          description={`Для «${task.title}». Зніміть зайве й відредагуйте перед створенням.`}
          items={proposal.subtasks.map(
            (s, i) =>
              ({
                key: `${i}:${s.title}`,
                action: {
                  type: "create_task",
                  task: {
                    title: s.title,
                    description: s.description,
                    priority: s.priority,
                    status: "todo",
                    parentId: proposal.parentId,
                  },
                },
                render: (action, edit) => (
                  <SubtaskEditor action={action as CreateAction} edit={edit} />
                ),
              }) satisfies ProposalItem,
          )}
          onClose={() => setReviewing(false)}
          onApplied={() => {
            setReviewing(false);
            close();
            onChanged?.();
          }}
        />
      )}
    </>
  );
}

function Clarification({
  questions,
  initialAnswers,
  round,
  onSubmit,
  trace,
}: {
  questions: string[];
  initialAnswers?: string[];
  round: number;
  onSubmit: (qa: QA[]) => void;
  trace: Parameters<typeof AgentTrace>[0]["steps"];
}) {
  const [answers, setAnswers] = useState(() => questions.map((_, i) => initialAnswers?.[i] ?? ""));
  const ready = answers.every((a) => a.trim());
  return (
    <form
      className={cn("grid", space.section)}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready)
          onSubmit(questions.map((question, i) => ({ question, answer: answers[i].trim() })));
      }}
    >
      <p className="text-sm text-muted-foreground">
        Агенту бракує деталей (раунд {round} з {MAX_CLARIFICATION_ROUNDS}).
      </p>
      {questions.map((q, i) => (
        <div key={i} className={cn("grid", space.field)}>
          <Label htmlFor={`q-${i}`}>{q}</Label>
          <Textarea
            id={`q-${i}`}
            rows={2}
            maxLength={500}
            value={answers[i]}
            onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))}
          />
        </div>
      ))}
      <AgentTrace steps={trace} />
      <DialogFooter>
        <Button type="submit" disabled={!ready}>
          Продовжити
        </Button>
      </DialogFooter>
    </form>
  );
}

function SubtaskEditor({
  action,
  edit,
}: {
  action: CreateAction;
  edit: (next: ApplyAction) => void;
}) {
  const t = action.task;
  const set = (patch: Partial<CreateAction["task"]>) =>
    edit({ ...action, task: { ...t, ...patch } });
  return (
    <div className={cn("grid", space.group)}>
      <div className={cn("flex", space.group)}>
        <Input
          aria-label="Назва підзадачі"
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
        aria-label="Опис підзадачі"
        rows={2}
        maxLength={1000}
        value={t.description}
        onChange={(e) => set({ description: e.target.value })}
      />
    </div>
  );
}
