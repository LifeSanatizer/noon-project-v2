import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { deleteCalendarEvent, getCalendarEventById, updateCalendarEvent } from "@/lib/calendar-store";
import { calendarEventUpdateSchema, getCalendarValidationErrorMessage } from "@/lib/calendar-validation";

type RouteProps = {
  params: Promise<{ eventId: string }>;
};

export async function GET(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite"]);
    if (!auth.ok) return auth.response;

    const { eventId } = await params;
    const event = await getCalendarEventById(eventId);
    if (!event) {
      return NextResponse.json({ error: "Calendar event not found" }, { status: 404 });
    }

    return NextResponse.json(event);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { eventId } = await params;
    const parsed = calendarEventUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getCalendarValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const event = await updateCalendarEvent(eventId, parsed.data, { actor: auth.session.userName || "Manager" });
    return NextResponse.json(event);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { eventId } = await params;
    await deleteCalendarEvent(eventId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
