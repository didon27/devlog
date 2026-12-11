"use client";

import { cn } from "@/lib/utils";
import { space } from "@/components/ui/spacing";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Task } from "@/db/schema";
import {
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Priority,
  type Status,
} from "@/lib/tasks/constants";
import { createTaskSchema } from "@/lib/tasks/validation";
import { tasksApi } from "./api";
import { NativeSelect } from "./native-select";

export type FormTarget =
  { mode: "create"; parentId: number | null; parentTitle?: string } | { mode: "edit"; task: Task };

export function TaskForm({
  target,
  onClose,
  onSaved,
}: {
  target: FormTarget | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {target && (
          <FormBody
            key={target.mode === "edit" ? target.task.id : "new"}
            target={target}
            onClose={onClose}
            onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormBody({
  target,
  onClose,
  onSaved,
}: {
  target: FormTarget;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = target.mode === "edit" ? target.task : null;
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [status, setStatus] = useState<Status>(editing?.status ?? "todo");
  const [priority, setPriority] = useState<Priority>(editing?.priority ?? "medium");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parentId = editing ? editing.parentId : (target as { parentId: number | null }).parentId;
    const parsed = createTaskSchema.safeParse({ title, description, status, priority, parentId });
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        const { parentId: _p, ...fields } = parsed.data;
        void _p;
        await tasksApi.update(editing.id, fields);
      } else {
        await tasksApi.create(parsed.data);
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка");
    } finally {
      setBusy(false);
    }
  }

  const heading = editing
    ? "Редагувати задачу"
    : target.mode === "create" && target.parentId
      ? `Нова підзадача${target.parentTitle ? ` до «${target.parentTitle}»` : ""}`
      : "Нова задача";

  return (
    <form onSubmit={submit} className={cn("grid", space.section)} noValidate>
      <DialogHeader>
        <DialogTitle>{heading}</DialogTitle>
      </DialogHeader>
      <div className={cn("grid", space.field)}>
        <Label htmlFor="task-title">Назва</Label>
        <Input
          id="task-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-invalid={error !== null && title.trim() === ""}
          autoFocus
        />
      </div>
      <div className={cn("grid", space.field)}>
        <Label htmlFor="task-desc">Опис</Label>
        <Textarea
          id="task-desc"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
        />
      </div>
      <div className={cn("flex", space.section)}>
        <div className={cn("grid", space.field)}>
          <Label htmlFor="task-status">Статус</Label>
          <NativeSelect
            id="task-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as Status)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className={cn("grid", space.field)}>
          <Label htmlFor="task-priority">Пріоритет</Label>
          <NativeSelect
            id="task-priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Скасувати
        </Button>
        <Button type="submit" disabled={busy}>
          {editing ? "Зберегти" : "Створити"}
        </Button>
      </DialogFooter>
    </form>
  );
}
