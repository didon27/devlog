import { getAvailability } from "@/agents/runtime/config";
import { AgentAvailabilityProvider } from "@/components/agents/shared/availability";
import { TaskBoard } from "@/components/tasks/task-board";
import { space } from "@/components/ui/spacing";
import { cn } from "@/lib/utils";
import { listTasks, subtaskProgress } from "@/lib/tasks/repository";

export const dynamic = "force-dynamic";

export default function Home() {
  const initial = listTasks({ sort: "createdAt", order: "desc" });
  const progress = subtaskProgress();
  return (
    <main className={cn("mx-auto grid max-w-4xl", space.page, space.section)}>
      <header className={cn("grid", space.stack)}>
        <h1 className="text-2xl font-semibold tracking-tight">DevLog</h1>
        <p className="text-sm text-muted-foreground">Трекер задач команди</p>
      </header>
      <AgentAvailabilityProvider value={getAvailability()}>
        <TaskBoard initialTasks={initial} initialProgress={progress} />
      </AgentAvailabilityProvider>
    </main>
  );
}
