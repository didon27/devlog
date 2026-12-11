"use client";

import { Clock, ListChecks, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { space } from "@/components/ui/spacing";
import type { Task } from "@/db/schema";
import {
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type Priority,
  type Status,
} from "@/lib/tasks/constants";
import { formatAge } from "@/lib/tasks/format";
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
  progress,
  actions,
}: {
  task: Task;
  isChild?: boolean;
  /** Підзадачі по всій БД (не лише видимі за фільтром); немає — у задачі їх немає. */
  progress?: { done: number; total: number };
  actions: TaskActions;
}) {
  // Підзадача може опинитись «коренем» у вибірці (батька сховав фільтр) — вона все одно підзадача.
  const isSub = isChild || task.parentId != null;
  return (
    <div
      data-testid="task-row"
      className={cn(
        "flex flex-wrap items-start rounded-lg border bg-card",
        space.columns,
        space.card,
        isChild && space.indent,
      )}
    >
      <div className={cn("grid min-w-48 flex-1", space.stack)}>
        <div className={cn("flex flex-wrap items-center", space.group)}>
          <span
            className={cn(
              "font-medium break-words",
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
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{task.description}</p>
        )}
        <div className={cn("flex items-center text-xs text-muted-foreground", space.columns)}>
          {/* Вік і дата залежать від «зараз» і часового поясу: SSR і браузер можуть розійтись. */}
          <span
            className={cn("inline-flex items-center", space.stack)}
            title={`Створено ${new Date(task.createdAt).toLocaleString("uk-UA")}`}
            suppressHydrationWarning
          >
            <Clock className="size-3.5" aria-hidden />
            {formatAge(task.createdAt)}
          </span>
          {progress && progress.total > 0 && (
            <span
              className={cn("inline-flex items-center tabular-nums", space.stack)}
              aria-label={`Підзадачі: виконано ${progress.done} з ${progress.total}`}
            >
              <ListChecks className="size-3.5" aria-hidden />
              {progress.done}/{progress.total}
            </span>
          )}
        </div>
      </div>
      <div className={cn("flex items-center", space.group)}>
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
        {/* Точки монтування агентів B і C. Декомпозиція — лише для задач верхнього рівня. */}
        {!isSub && <DecomposeAgent task={task} onChanged={actions.onChanged} />}
        <StatusUpdateAgent task={task} />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label={`Дії: ${task.title}`} />}
          >
            <MoreHorizontal />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {!isSub && (
              <DropdownMenuItem onClick={() => actions.onAddSubtask(task)}>
                <Plus /> Додати підзадачу
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => actions.onEdit(task)}>
              <Pencil /> Редагувати
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => actions.onDelete(task)}>
              <Trash2 /> Видалити
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
