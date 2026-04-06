import { addDays, todayIso } from "@/lib/date";
import { isUserOutToday } from "@/lib/task-utils";
import type { AvailabilityEntry, CalendarEvent, CalendarImpactItem } from "@/lib/calendar-types";
import type { User } from "@/lib/types";

export function isIsoDate(value?: string) {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

export function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function diffDays(startIso: string, endIso: string) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((utcEnd - utcStart) / (24 * 60 * 60 * 1000));
}

export function addDaysLocal(dateIso: string, days: number) {
  return addDays(dateIso, days);
}

export function getEventEndDate(event: CalendarEvent) {
  return event.endDate || event.startDate;
}

export function overlapsDateRange(leftStart: string, leftEnd: string, rightStart: string, rightEnd: string) {
  return leftStart <= rightEnd && rightStart <= leftEnd;
}

export function getMonthKey(dateIso: string) {
  return dateIso.slice(0, 7);
}

export function buildMonthDays(monthKey: string) {
  const [year, month] = monthKey.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const last = new Date(year, month, 0);
  const days = [] as string[];
  for (let day = 1; day <= last.getDate(); day += 1) {
    const current = new Date(first.getFullYear(), first.getMonth(), day);
    days.push(current.toISOString().slice(0, 10));
  }
  return days;
}

export function getMonthOptions(events: CalendarEvent[], availabilityEntries: AvailabilityEntry[]) {
  const keys = new Set<string>();

  events.forEach((event) => {
    if (!isIsoDate(event.startDate) || !isIsoDate(getEventEndDate(event))) return;
    let cursor = event.startDate;
    const end = getEventEndDate(event);
    while (cursor <= end) {
      keys.add(getMonthKey(cursor));
      cursor = addDays(cursor, 1);
    }
  });

  availabilityEntries.forEach((entry) => {
    if (!isIsoDate(entry.startDate) || !isIsoDate(entry.endDate)) return;
    let cursor = entry.startDate;
    while (cursor <= entry.endDate) {
      keys.add(getMonthKey(cursor));
      cursor = addDays(cursor, 1);
    }
  });

  if (keys.size === 0) {
    keys.add(todayIso().slice(0, 7));
  }

  return [...keys].sort();
}

export function buildCalendarImpactItems(events: CalendarEvent[], entries: AvailabilityEntry[], users: User[]) {
  const userMap = new Map(users.map((user) => [user.userId, user]));

  return events
    .map((event) => {
      const owner = event.pocUserId ? userMap.get(event.pocUserId) || null : null;
      const conflictingEntries = owner
        ? entries.filter(
            (entry) =>
              entry.userId === owner.userId &&
              overlapsDateRange(event.startDate, getEventEndDate(event), entry.startDate, entry.endDate),
          )
        : [];

      const ownerOutToday = owner ? isUserOutToday(owner) : false;

      return {
        event,
        owner,
        conflictingEntries,
        ownerOutToday,
      } satisfies CalendarImpactItem;
    })
    .filter((item) => item.conflictingEntries.length > 0 || item.ownerOutToday)
    .sort((left, right) => left.event.startDate.localeCompare(right.event.startDate));
}

export function getEventToneClass(event: CalendarEvent) {
  if (event.priority === "P0") return "calendar-event-tone-p0";
  if (event.status === "blocked") return "calendar-event-tone-blocked";
  if (event.status === "tentative") return "calendar-event-tone-tentative";
  if (event.status === "open_slot") return "calendar-event-tone-open";
  return "calendar-event-tone-confirmed";
}

export function getAvailabilityToneClass(entry: AvailabilityEntry) {
  if (["annual_leave", "sick_leave", "out_of_office", "public_holiday"].includes(entry.entryType)) return "calendar-availability-tone-out";
  if (["comp_off", "weekend_shift"].includes(entry.entryType)) return "calendar-availability-tone-shift";
  if (entry.entryType === "birthday") return "calendar-availability-tone-info";
  return "calendar-availability-tone-working";
}

export function makeEmptyCalendarEvent(): CalendarEvent {
  const today = todayIso();
  return {
    eventId: "",
    parentEventId: "",
    title: "",
    plannerType: "Q2_HW",
    market: "UAE",
    slotLabel: "",
    pocUserId: "",
    sourceTaskId: "",
    startDate: today,
    endDate: addDays(today, 1),
    startTime: "00:00",
    endTime: "23:59",
    timeZone: "Asia/Dubai",
    status: "confirmed",
    priority: "P2",
    note: "",
    displayMode: "date_range",
    phaseLabel: "",
    isAllDay: true,
    updatedAtIso: "",
  };
}
