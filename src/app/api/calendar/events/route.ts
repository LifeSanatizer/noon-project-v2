import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { createCalendarEvent, getCalendarEvents } from "@/lib/calendar-store";
import { calendarEventCreateSchema, getCalendarValidationErrorMessage } from "@/lib/calendar-validation";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite"]);
    if (!auth.ok) return auth.response;

    const events = await getCalendarEvents();
    return NextResponse.json(events);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const parsed = calendarEventCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getCalendarValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const event = await createCalendarEvent(parsed.data, { actor: auth.session.userName || "Manager" });
    return NextResponse.json(event, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
