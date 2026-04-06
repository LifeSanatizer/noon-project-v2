import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { createAvailabilityEntry, getAvailabilityEntries } from "@/lib/calendar-store";
import { availabilityEntryCreateSchema, getCalendarValidationErrorMessage } from "@/lib/calendar-validation";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite"]);
    if (!auth.ok) return auth.response;

    const entries = await getAvailabilityEntries();
    return NextResponse.json(entries);
  } catch (error) {
    return toErrorResponse(error);
  }
}


export async function POST(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const parsed = availabilityEntryCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getCalendarValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const entry = await createAvailabilityEntry(parsed.data);
    return NextResponse.json(entry, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
