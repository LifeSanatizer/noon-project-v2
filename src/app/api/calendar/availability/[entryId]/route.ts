import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { deleteAvailabilityEntry, getAvailabilityEntries, updateAvailabilityEntry } from "@/lib/calendar-store";
import { availabilityEntryUpdateSchema, getCalendarValidationErrorMessage } from "@/lib/calendar-validation";

type RouteProps = {
  params: Promise<{ entryId: string }>;
};

export async function PATCH(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { entryId } = await params;
    const parsed = availabilityEntryUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getCalendarValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const entry = await updateAvailabilityEntry(entryId, parsed.data);
    return NextResponse.json(entry);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { entryId } = await params;
    await deleteAvailabilityEntry(entryId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
