import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { deleteTaskCalendarEvents, syncTaskCalendarEvent } from "@/lib/calendar-store";
import { deleteTask, getTaskById, updateTask } from "@/lib/store";
import { getValidationErrorMessage, taskUpdateSchema } from "@/lib/validation";

type RouteProps = {
  params: Promise<{ taskId: string }>;
};

export async function GET(_request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(_request, ["manager", "onsite", "design"]);
    if (!auth.ok) return auth.response;

    const { taskId } = await params;
    const task = await getTaskById(taskId);

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    return NextResponse.json(task);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite", "design"]);
    if (!auth.ok) return auth.response;

    const { taskId } = await params;
    const parsed = taskUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const actor = auth.session.userName || (auth.session.role === "manager" ? "Manager" : auth.session.role === "design" ? "Design" : "Onsite");
    const task = await updateTask(taskId, parsed.data, {
      actor,
      source: typeof parsed.data.lastUpdatedBy === "string" && parsed.data.lastUpdatedBy ? parsed.data.lastUpdatedBy : "Tasks API",
    });
    await syncTaskCalendarEvent(task, { actor });
    return NextResponse.json(task);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { taskId } = await params;
    await deleteTask(taskId, {
      actor: "Manager",
      source: "Tasks API",
    });
    await deleteTaskCalendarEvents(taskId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
