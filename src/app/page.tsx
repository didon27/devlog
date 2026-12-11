import { getAvailability } from "@/agents/runtime/config";
import { AgentAvailabilityProvider } from "@/components/agents/shared/availability";
import { TaskBoard } from "@/components/tasks/task-board";
import { listTasks } from "@/lib/tasks/repository";

export const dynamic = "force-dynamic";

export default function Home() {
  const initial = listTasks({ sort: "createdAt", order: "desc" });
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">DevLog</h1>
      <p className="mb-6 text-sm text-muted-foreground">Трекер задач команди</p>
      <AgentAvailabilityProvider value={getAvailability()}>
        <TaskBoard initialTasks={initial} />
      </AgentAvailabilityProvider>
    </main>
  );
}
