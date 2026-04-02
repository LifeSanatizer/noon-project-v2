import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { createTask, getTasks } from "@/lib/store";
import { todayIso } from "@/lib/date";
import { getValidationErrorMessage, taskCreateSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite", "design"]);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const owner = searchParams.get("owner");
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const excludeSnoozed = searchParams.get("excludeSnoozed") === "true";
    const today = todayIso();

    let tasks = await getTasks();

    if (owner) {
      tasks = tasks.filter((task) => task.assignedOwner === owner);
    }
    if (status) {
      tasks = tasks.filter((task) => task.deploymentStatus === status);
    }
    if (priority) {
      tasks = tasks.filter((task) => task.priority === priority);
    }
    if (excludeSnoozed) {
      tasks = tasks.filter((task) => !task.snoozeUntil || task.snoozeUntil <= today);
    }

    return NextResponse.json(tasks);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const parsed = taskCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const task = await createTask(parsed.data, { actor: "Manager", source: "Tasks API" });
    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
