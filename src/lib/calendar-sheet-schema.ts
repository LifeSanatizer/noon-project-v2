import type { AvailabilityEntry, CalendarEvent } from "@/lib/calendar-types";

export const CALENDAR_EVENT_HEADERS: Array<keyof CalendarEvent> = [
  "eventId",
  "parentEventId",
  "title",
  "plannerType",
  "market",
  "slotLabel",
  "pocUserId",
  "sourceTaskId",
  "startDate",
  "endDate",
  "startTime",
  "endTime",
  "timeZone",
  "status",
  "priority",
  "note",
  "displayMode",
  "phaseLabel",
  "isAllDay",
  "updatedAtIso",
];

export const AVAILABILITY_ENTRY_HEADERS: Array<keyof AvailabilityEntry> = [
  "entryId",
  "userId",
  "entryType",
  "startDate",
  "endDate",
  "note",
  "approvalStatus",
  "market",
  "updatedAtIso",
];
