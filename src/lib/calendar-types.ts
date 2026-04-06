import type { Market, Priority, User } from "@/lib/types";

export const calendarPlannerTypes = ["Q2_HW", "P1", "TOPICAL"] as const;
export const calendarEventStatuses = ["confirmed", "tentative", "blocked", "open_slot"] as const;
export const calendarDisplayModes = ["single_day", "date_range", "milestone"] as const;
export const availabilityEntryTypes = [
  "annual_leave",
  "comp_off",
  "sick_leave",
  "working",
  "weekend_shift",
  "public_holiday",
  "birthday",
  "out_of_office",
] as const;
export const availabilityApprovalStatuses = ["approved", "tentative", "draft"] as const;

export type CalendarPlannerType = (typeof calendarPlannerTypes)[number];
export type CalendarEventStatus = (typeof calendarEventStatuses)[number];
export type CalendarDisplayMode = (typeof calendarDisplayModes)[number];
export type AvailabilityEntryType = (typeof availabilityEntryTypes)[number];
export type AvailabilityApprovalStatus = (typeof availabilityApprovalStatuses)[number];

export type CalendarEvent = {
  eventId: string;
  parentEventId: string;
  title: string;
  plannerType: CalendarPlannerType;
  market: Market;
  slotLabel: string;
  pocUserId: string;
  sourceTaskId: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  timeZone: string;
  status: CalendarEventStatus;
  priority: Priority;
  note: string;
  displayMode: CalendarDisplayMode;
  phaseLabel: string;
  isAllDay: boolean;
  updatedAtIso: string;
};

export type AvailabilityEntry = {
  entryId: string;
  userId: string;
  entryType: AvailabilityEntryType;
  startDate: string;
  endDate: string;
  note: string;
  approvalStatus: AvailabilityApprovalStatus;
  market: string;
  updatedAtIso: string;
};

export type CalendarImpactItem = {
  event: CalendarEvent;
  owner: User | null;
  conflictingEntries: AvailabilityEntry[];
  ownerOutToday: boolean;
};
