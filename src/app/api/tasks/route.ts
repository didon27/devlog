import { NextResponse } from "next/server";
import { createTask, listTasks, subtaskProgress } from "@/lib/tasks/repository";
import { errorResponse, readJson } from "@/lib/tasks/http";
import { createTaskSchema, listQuerySchema } from "@/lib/tasks/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const params = Object.fromEntries(new URL(req.url).searchParams);
    // progress — по всій БД: фільтр за статусом не має спотворювати «2/3» у батька.
    return NextResponse.json({
      tasks: listTasks(listQuerySchema.parse(params)),
      progress: subtaskProgress(),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const input = createTaskSchema.parse(await readJson(req));
    return NextResponse.json({ task: createTask(input) }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
