import type { Task } from "@/db/schema";
import type { SubtaskProgress } from "@/lib/tasks/repository";
import type { CreateTaskInput, UpdateTaskInput } from "@/lib/tasks/validation";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? "Помилка запиту");
  return body as T;
}

export const tasksApi = {
  list: (qs: URLSearchParams) =>
    call<{ tasks: Task[]; progress: SubtaskProgress }>(`/api/tasks?${qs}`),
  create: (input: Partial<CreateTaskInput>) =>
    call<{ task: Task }>("/api/tasks", { method: "POST", body: JSON.stringify(input) }),
  update: (id: number, input: UpdateTaskInput) =>
    call<{ task: Task }>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: number) =>
    call<{ deletedChildren: number }>(`/api/tasks/${id}`, { method: "DELETE" }),
};
