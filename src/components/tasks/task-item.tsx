"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Task } from "@/db/schema";
import {
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Priority,
  type Status,
} from "@/lib/tasks/constants";
import { cn } from "@/lib/utils";
import { DecomposeAgent } from "@/components/agents/decompose/decompose-agent";
import { StatusUpdateAgent } from "@/components/agents/status-update/status-update-agent";
import { NativeSelect } from "./native-select";

const PRIORITY_CLASS: Record<Priority, string> = {
  high: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
  medium: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  low: "bg-muted text-muted-foreground",
};

export type TaskActions = {
  onStatus: (task: Task, status: Status) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onAddSubtask: (task: Task) => void;
  /** Після застосування пропозиції агента — перезавантажити список. */
  onChanged: () => void;
};

export function TaskItem({
  task,
  isChild,
  actions,
}: {
  task: Task;
  isChild?: boolean;
  actions: TaskActions;
}) {
  // Підзадача може опинитись «коренем» у вибірці (батька сховав фільтр) — вона все одно підзадача.
  const isSub = isChild || task.parentId != null;
  return (
    <div
      data-testid="task-row"
      className={cn("flex items-start gap-3 rounded-lg border bg-card p-3", isChild && "ml-8")}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "font-medium",
              task.status === "done" && "text-muted-foreground line-through",
            )}
          >
            {task.title}
          </span>
          {isSub && !isChild && <Badge variant="outline">Підзадача</Badge>}
          <Badge className={PRIORITY_CLASS[task.priority]} variant="secondary">
            {PRIORITY_LABEL[task.priority]}
          </Badge>
        </div>
        {task.description && (
          <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
            {task.description}
          </p>
        )}
      </div>
      <NativeSelect
        aria-label={`Статус: ${task.title}`}
        value={task.status}
        onChange={(e) => actions.onStatus(task, e.target.value as Status)}
      >
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </NativeSelect>
      <div className="flex gap-1">
        {/* Точки монтування агентів B і C. Декомпозиція — лише для задач верхнього рівня. */}
        {!isSub && <DecomposeAgent task={task} onChanged={actions.onChanged} />}
        <StatusUpdateAgent task={task} />
        {!isSub && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Додати підзадачу"
            onClick={() => actions.onAddSubtask(task)}
          >
            <Plus />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Редагувати"
          onClick={() => actions.onEdit(task)}
        >
          <Pencil />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Видалити"
          onClick={() => actions.onDelete(task)}
        >
          <Trash2 />
        </Button>
      </div>
    </div>
  );
}
