"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { space } from "@/components/ui/spacing";
import type { Task } from "@/db/schema";
import { STATUSES, STATUS_LABEL, type Status } from "@/lib/tasks/constants";
import type { SubtaskProgress } from "@/lib/tasks/repository";
import { plural } from "@/lib/tasks/format";
import { groupTasks } from "@/lib/tasks/sort";
import { cn } from "@/lib/utils";
import { PrioritizeAgent } from "@/components/agents/prioritize/prioritize-agent";
import { TriageAgent } from "@/components/agents/triage/triage-agent";
import { tasksApi } from "./api";
import { NativeSelect } from "./native-select";
import { TaskForm, type FormTarget } from "./task-form";
import { TaskItem, type TaskActions } from "./task-item";

export function TaskBoard({
  initialTasks,
  initialProgress,
}: {
  initialTasks: Task[];
  initialProgress: SubtaskProgress;
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [progress, setProgress] = useState(initialProgress);
  const [status, setStatus] = useState<Status | "all">("all");
  const [sort, setSort] = useState<"priority" | "createdAt">("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [form, setForm] = useState<FormTarget | null>(null);
  const [toDelete, setToDelete] = useState<Task | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Актуальні фільтр/сортування: refresh() після PATCH/DELETE не має відкочувати вибір користувача.
  const view = useRef<{
    status: Status | "all";
    sort: "priority" | "createdAt";
    order: "asc" | "desc";
  }>({
    status: "all",
    sort: "createdAt",
    order: "desc",
  });
  const latestRequest = useRef(0);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(
    async (next: { status: Status | "all"; sort: string; order: string }) => {
      const qs = new URLSearchParams({ sort: next.sort, order: next.order });
      if (next.status !== "all") qs.set("status", next.status);
      // Відповідь на застарілий запит (швидка зміна фільтра/сортування) відкидаємо.
      const requestId = ++latestRequest.current;
      try {
        const list = await tasksApi.list(qs);
        if (requestId !== latestRequest.current) return;
        setTasks(list.tasks);
        setProgress(list.progress);
        setError(null);
      } catch (e) {
        if (requestId !== latestRequest.current) return;
        setError(e instanceof Error ? e.message : "Помилка завантаження");
      }
    },
    [],
  );
  const refresh = (
    patch: Partial<{
      status: Status | "all";
      sort: "priority" | "createdAt";
      order: "asc" | "desc";
    }> = {},
  ) => {
    const next = { ...view.current, ...patch };
    view.current = next;
    setStatus(next.status);
    setSort(next.sort);
    setOrder(next.order);
    return reload(next);
  };

  const grouped = useMemo(() => groupTasks(tasks), [tasks]);
  const [childCount, setChildCount] = useState(0);

  const actions: TaskActions = {
    onStatus: async (task, s) => {
      try {
        await tasksApi.update(task.id, { status: s });
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Помилка");
      }
    },
    onEdit: (task) => setForm({ mode: "edit", task }),
    onDelete: async (task) => {
      // Свіжий прогрес по всій БД: кількість для попередження про каскад не має бути застарілою.
      const fresh = await tasksApi
        .list(new URLSearchParams())
        .then((r) => r.progress)
        .catch(() => progress);
      setChildCount(fresh[task.id]?.total ?? 0);
      setToDelete(task);
    },
    onAddSubtask: (task) => setForm({ mode: "create", parentId: task.id, parentTitle: task.title }),
    onChanged: () => void refresh(),
  };

  async function confirmDelete() {
    if (!toDelete || deleting) return;
    setDeleting(true);
    try {
      await tasksApi.remove(toDelete.id);
      setToDelete(null);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Помилка");
      setToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={cn("grid", space.section)}>
      <div className={cn("flex flex-wrap items-center", space.group)}>
        <Button onClick={() => setForm({ mode: "create", parentId: null })}>
          <Plus /> Нова задача
        </Button>
        <NativeSelect
          aria-label="Фільтр за статусом"
          value={status}
          onChange={(e) => refresh({ status: e.target.value as Status | "all" })}
        >
          <option value="all">Усі статуси</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Сортування"
          value={sort}
          onChange={(e) => refresh({ sort: e.target.value as "priority" | "createdAt" })}
        >
          <option value="createdAt">За датою створення</option>
          <option value="priority">За пріоритетом</option>
        </NativeSelect>
        <NativeSelect
          aria-label="Напрям"
          value={order}
          onChange={(e) => refresh({ order: e.target.value as "asc" | "desc" })}
        >
          <option value="desc">{sort === "priority" ? "Високий → низький" : "Спершу нові"}</option>
          <option value="asc">{sort === "priority" ? "Низький → високий" : "Спершу старі"}</option>
        </NativeSelect>
        {/* Точки монтування агентів A і D. */}
        <div className={cn("ml-auto flex", space.group)}>
          <PrioritizeAgent />
          <TriageAgent onChanged={() => void refresh()} />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {grouped.length === 0 ? (
        <p
          className={cn(
            "rounded-lg border border-dashed text-center text-sm text-muted-foreground",
            space.empty,
          )}
        >
          Задач немає. Створіть першу.
        </p>
      ) : (
        <div className={cn("grid", space.group)}>
          {grouped.map((t) => (
            <div key={t.id} className={cn("grid", space.group)}>
              <TaskItem task={t} progress={progress[t.id]} actions={actions} />
              {t.children.map((c) => (
                <TaskItem key={c.id} task={c} isChild actions={actions} />
              ))}
            </div>
          ))}
        </div>
      )}

      <TaskForm
        target={form}
        onClose={() => setForm(null)}
        onSaved={() => {
          setForm(null);
          void refresh();
        }}
      />

      <Dialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Видалити задачу?</DialogTitle>
            <DialogDescription>
              «{toDelete?.title}»
              {childCount > 0
                ? ` має ${childCount} ${plural(childCount, ["підзадачу", "підзадачі", "підзадач"])} — ${childCount === 1 ? "її" : "їх"} буде видалено разом з нею.`
                : " буде видалено безповоротно."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setToDelete(null)}>
              Скасувати
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              Видалити
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
