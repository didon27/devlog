"use client";

import { useId, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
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

/** Плашка статусу: сірий — до виконання, синій — в роботі, зелений — готово. */
const STATUS_CLASS: Record<Status, string> = {
  todo: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200",
  "in-progress": "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  done: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
};

export type TaskActions = {
  onStatus: (task: Task, status: Status) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onAddSubtask: (task: Task) => void;
  /** Після застосування пропозиції агента — перезавантажити список. */
  onChanged: () => void;
};

/** Статус як кольорова плашка; це ж і контрол зміни статусу. */
function StatusPill({
  task,
  actions,
  compact,
}: {
  task: Task;
  actions: TaskActions;
  compact?: boolean;
}) {
  return (
    <NativeSelect
      aria-label={`Статус: ${task.title}`}
      value={task.status}
      onChange={(e) => actions.onStatus(task, e.target.value as Status)}
      className={cn(
        "rounded-full border-transparent font-medium",
        "text-xs",
        compact ? "h-6" : "h-7",
        STATUS_CLASS[task.status],
      )}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_LABEL[s]}
        </option>
      ))}
    </NativeSelect>
  );
}

function TaskMenu({
  task,
  actions,
  canAddSubtask,
  compact,
}: {
  task: Task;
  actions: TaskActions;
  canAddSubtask: boolean;
  compact?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={compact ? "icon-xs" : "icon"}
            aria-label={`Дії: ${task.title}`}
          />
        }
      >
        <MoreHorizontal />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {canAddSubtask && (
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
  );
}

/** Вік задачі; повна дата створення — у підказці. */
function TaskAge({ createdAt }: { createdAt: string }) {
  return (
    // Вік і дата залежать від «зараз» і часового поясу: SSR і браузер можуть розійтись.
    <span
      className={cn("inline-flex items-center", space.stack)}
      title={`Створено ${new Date(createdAt).toLocaleString("uk-UA")}`}
      suppressHydrationWarning
    >
      <Clock className="size-3.5" aria-hidden />
      {formatAge(createdAt)}
    </span>
  );
}

/**
 * Підзадача — компактний рядок усередині картки батька. Агентів на підзадачах немає.
 * Клік по назві розгортає під рядком опис і вік.
 */
function SubtaskRow({ task, actions }: { task: Task; actions: TaskActions }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  return (
    <li data-testid="subtask-row" className={cn("grid", space.stack, space.row)}>
      <div className={cn("flex items-center", space.group)}>
        <StatusPill task={task} actions={actions} compact />
        <button
          type="button"
          className={cn(
            "flex min-w-0 flex-1 items-center text-left text-sm hover:text-foreground rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
            space.stack,
            task.status === "done" && "text-muted-foreground line-through",
          )}
          aria-expanded={open}
          aria-controls={open ? detailsId : undefined}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? (
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          )}
          <span className="truncate">{task.title}</span>
        </button>
        <Badge className={PRIORITY_CLASS[task.priority]} variant="secondary">
          {PRIORITY_LABEL[task.priority]}
        </Badge>
        <TaskMenu task={task} actions={actions} canAddSubtask={false} compact />
      </div>
      {open && (
        <div
          id={detailsId}
          className={cn("grid text-sm text-muted-foreground", space.stack, space.rowDetails)}
        >
          <p className="whitespace-pre-wrap break-words">{task.description || "Без опису."}</p>
          <div className="text-xs">
            <TaskAge createdAt={task.createdAt} />
          </div>
        </div>
      )}
    </li>
  );
}

export function TaskItem({
  task,
  subtasks = [],
  progress,
  actions,
}: {
  task: Task;
  /** Підзадачі, видимі за поточним фільтром. */
  subtasks?: Task[];
  /** Підзадачі по всій БД (не лише видимі за фільтром); немає — у задачі їх немає. */
  progress?: { done: number; total: number };
  actions: TaskActions;
}) {
  // Підзадача може опинитись окремою карткою (батька сховав фільтр) — вона все одно підзадача.
  const isSub = task.parentId != null;
  const [open, setOpen] = useState(true);
  // Зʼявилась нова підзадача (напр. «Додати підзадачу» у згорнутій картці) — розгортаємо, щоб її було видно.
  const [seenCount, setSeenCount] = useState(subtasks.length);
  if (subtasks.length !== seenCount) {
    if (subtasks.length > seenCount) setOpen(true);
    setSeenCount(subtasks.length);
  }
  const listId = useId();
  const hasProgress = progress && progress.total > 0;

  return (
    <div
      data-testid="task-row"
      className={cn("grid rounded-lg border bg-card", space.columns, space.card)}
    >
      <div className={cn("flex flex-wrap items-start", space.columns)}>
        <div className={cn("grid min-w-48 flex-1", space.stack)}>
          <div className={cn("flex flex-wrap items-center", space.group)}>
            {subtasks.length > 0 ? (
              // Клік по назві згортає/розгортає підзадачі, видимі за фільтром.
              <button
                type="button"
                className={cn(
                  "inline-flex items-center text-left font-medium break-words hover:text-foreground rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                  space.stack,
                  task.status === "done" && "text-muted-foreground line-through",
                )}
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? (
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                ) : (
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                )}
                {task.title}
              </button>
            ) : (
              <span
                className={cn(
                  "font-medium break-words",
                  task.status === "done" && "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </span>
            )}
            {isSub && <Badge variant="outline">Підзадача</Badge>}
            <Badge className={PRIORITY_CLASS[task.priority]} variant="secondary">
              {PRIORITY_LABEL[task.priority]}
            </Badge>
          </div>
          {task.description && (
            <p className="truncate text-sm text-muted-foreground" title={task.description}>
              {task.description}
            </p>
          )}
          <div className={cn("flex items-center text-xs text-muted-foreground", space.columns)}>
            <TaskAge createdAt={task.createdAt} />
            {hasProgress && (
              // Прогрес — по всій БД, а не лише видимі за фільтром підзадачі.
              <span
                className={cn("inline-flex items-center tabular-nums", space.stack)}
                title={`Підзадачі: виконано ${progress.done} з ${progress.total}`}
              >
                <ListChecks className="size-3.5" aria-hidden />
                {progress.done}/{progress.total}
                <span className="sr-only"> — підзадачі виконано</span>
              </span>
            )}
          </div>
        </div>
        <div className={cn("flex items-center", space.group)}>
          <StatusPill task={task} actions={actions} />
          {/* Точки монтування агентів B і C — лише для задач верхнього рівня. */}
          {!isSub && <DecomposeAgent task={task} onChanged={actions.onChanged} />}
          {!isSub && <StatusUpdateAgent task={task} />}
          <TaskMenu task={task} actions={actions} canAddSubtask={!isSub} />
        </div>
      </div>
      {subtasks.length > 0 && open && (
        <ul id={listId} className="divide-y rounded-md border">
          {subtasks.map((c) => (
            <SubtaskRow key={c.id} task={c} actions={actions} />
          ))}
        </ul>
      )}
    </div>
  );
}
