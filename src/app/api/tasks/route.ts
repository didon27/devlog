import { NextResponse } from "next/server";
import { createTask, listTasks } from "@/lib/tasks/repository";
import { errorResponse, readJson } from "@/lib/tasks/http";
import { createTaskSchema, listQuerySchema } from "@/lib/tasks/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const params = Object.fromEntries(new URL(req.url).searchParams);
    return NextResponse.json({ tasks: listTasks(listQuerySchema.parse(params)) });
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
