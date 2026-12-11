import { z } from "zod";
import { dataBlock, defineTool, type AgentDefinition } from "@/agents/runtime/agent";
import { MODELS } from "@/agents/runtime/config";
import { listTasks } from "@/lib/tasks/repository";

/**
 * Мінімальний агент для перевірки спільного циклу. Не використовується в продукті.
 * Схема — за конвенцією рантайму: корінь object, варіанти через `kind`, nullable замість optional.
 */
export const fixtureOutput = z.object({
  kind: z.enum(["plan", "clarification"]),
  taskIds: z.array(z.number().int()).nullable(),
  note: z.string().nullable(),
  questions: z.array(z.string()).nullable(),
});
export type FixtureOutput = z.infer<typeof fixtureOutput>;

export const plan = (taskIds: number[], note = ""): FixtureOutput => ({
  kind: "plan",
  taskIds,
  note,
  questions: null,
});

export const fixtureAgent: AgentDefinition<{ hint: string }, FixtureOutput> = {
  name: "fixture",
  modelEnv: "MODEL_FIXTURE",
  defaultModel: MODELS.haiku,
  effort: "low",
  maxTokens: 4000,
  maxIterations: 3,
  system:
    "You are a test planning agent. First call list_tasks (status: null) to see the tasks. " +
    'Then answer with kind "plan": taskIds — ids of up to 2 tasks to do first, note — one short sentence, questions — null.',
  tools: [
    defineTool({
      name: "list_tasks",
      description: "List tasks, optionally by status.",
      input: z.object({ status: z.enum(["todo", "in-progress", "done"]).nullable() }),
      run: (input, ctx) =>
        ctx
          .see(
            listTasks(
              { status: input.status ?? undefined, sort: "priority", order: "desc" },
              ctx.db,
            ),
          )
          .map((t) => ({ id: t.id, title: t.title })),
      summarize: (r) => `Задач: ${(r as unknown[]).length}`,
    }),
  ],
  output: fixtureOutput,
  buildUserMessage: (input) => `Plan the day.\n${dataBlock("hint", input.hint)}`,
  taskIdsOf: (o) => o.taskIds ?? [],
  clarificationOf: (o) => (o.kind === "clarification" ? (o.questions ?? []) : null),
};
