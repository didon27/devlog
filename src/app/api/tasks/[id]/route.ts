import { NextResponse } from "next/server";
import { deleteTask, getTask, updateTask } from "@/lib/tasks/repository";
import { errorResponse, parseId, readJson } from "@/lib/tasks/http";
import { updateTaskSchema } from "@/lib/tasks/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  try {
    return NextResponse.json({ task: getTask(parseId((await params).id)) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const id = parseId((await params).id);
    const input = updateTaskSchema.parse(await readJson(req));
    return NextResponse.json({ task: updateTask(id, input) });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  try {
    return NextResponse.json(deleteTask(parseId((await params).id)));
  } catch (e) {
    return errorResponse(e);
  }
}
