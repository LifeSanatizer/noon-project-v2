import { randomUUID } from "node:crypto";
import { getDubaiTimestampParts, todayIso } from "@/lib/date";
import { AppError } from "@/lib/errors";
import { demoAvailabilityEntries, demoCalendarEvents } from "@/lib/calendar-demo-data";
import {
  appendAvailabilityEntryRow,
  appendCalendarEventRow,
  deleteAvailabilityEntryRow,
  deleteCalendarEventRow,
  ensureCalendarSheetSchema,
  readAvailabilityEntryRows,
  readCalendarEventRows,
  rebuildCalendarViews,
  updateAvailabilityEntryRow,
  updateCalendarEventRow,
} from "@/lib/calendar-google-sheets";
import type { AvailabilityEntry, CalendarEvent } from "@/lib/calendar-types";
import type { Task, User } from "@/lib/types";
import { getUsers } from "@/lib/store";

let inMemoryCalendarEvents = [...demoCalendarEvents];
let inMemoryAvailabilityEntries = [...demoAvailabilityEntries];

type MutationMeta = {
  actor?: string;
};

function hasCalendarSheetsConfig() {
  return Boolean(process.env.APPS_SCRIPT_WEB_APP_URL && process.env.APPS_SCRIPT_SHARED_SECRET);
}

function toBoolean(value: string | boolean | undefined) {
  return value === true || value === "true" || value === "TRUE" || value === "Yes";
}

function normalizeIsoLikeDate(value?: string) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function normalizeTime(value?: string, fallback = "") {
  const raw = String(value ?? "").trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(raw) ? raw : fallback;
}

function normalizePlannerType(value?: string): CalendarEvent["plannerType"] {
  return value === "P1" || value === "TOPICAL" ? value : "Q2_HW";
}

function normalizeStatus(value?: string): CalendarEvent["status"] {
  return value === "tentative" || value === "blocked" || value === "open_slot" ? value : "confirmed";
}

function normalizeDisplayMode(value?: string): CalendarEvent["displayMode"] {
  return value === "single_day" || value === "milestone" ? value : "date_range";
}

function normalizePriority(value?: string): CalendarEvent["priority"] {
  return value === "P0" || value === "P1" || value === "P3" ? value : "P2";
}

function normalizeAvailabilityType(value?: string): AvailabilityEntry["entryType"] {
  if (["annual_leave", "comp_off", "sick_leave", "working", "weekend_shift", "public_holiday", "birthday"].includes(String(value))) {
    return value as AvailabilityEntry["entryType"];
  }
  return "out_of_office";
}

function normalizeApprovalStatus(value?: string): AvailabilityEntry["approvalStatus"] {
  return value === "tentative" || value === "draft" ? value : "approved";
}

function fromCalendarEventRow(row: Record<string, string>): CalendarEvent {
  return {
    eventId: row.eventId || `CAL-${randomUUID().slice(0, 8).toUpperCase()}`,
    parentEventId: row.parentEventId || "",
    title: row.title || "Untitled event",
    plannerType: normalizePlannerType(row.plannerType),
    market: row.market === "KSA" ? "KSA" : "UAE",
    slotLabel: row.slotLabel || "",
    pocUserId: row.pocUserId || "",
    sourceTaskId: row.sourceTaskId || "",
    startDate: normalizeIsoLikeDate(row.startDate) || todayIso(),
    endDate: normalizeIsoLikeDate(row.endDate) || normalizeIsoLikeDate(row.startDate) || todayIso(),
    startTime: normalizeTime(row.startTime, "00:00"),
    endTime: normalizeTime(row.endTime, "23:59"),
    timeZone: row.timeZone || "Asia/Dubai",
    status: normalizeStatus(row.status),
    priority: normalizePriority(row.priority),
    note: row.note || "",
    displayMode: normalizeDisplayMode(row.displayMode),
    phaseLabel: row.phaseLabel || "",
    isAllDay: toBoolean(row.isAllDay || "TRUE"),
    updatedAtIso: row.updatedAtIso || new Date().toISOString(),
  };
}

function fromAvailabilityEntryRow(row: Record<string, string>): AvailabilityEntry {
  return {
    entryId: row.entryId || `AVL-${randomUUID().slice(0, 8).toUpperCase()}`,
    userId: row.userId || "",
    entryType: normalizeAvailabilityType(row.entryType),
    startDate: normalizeIsoLikeDate(row.startDate) || todayIso(),
    endDate: normalizeIsoLikeDate(row.endDate) || normalizeIsoLikeDate(row.startDate) || todayIso(),
    note: row.note || "",
    approvalStatus: normalizeApprovalStatus(row.approvalStatus),
    market: row.market || "",
    updatedAtIso: row.updatedAtIso || new Date().toISOString(),
  };
}

async function validateCalendarEventWrite(event: Partial<CalendarEvent>) {
  if (!event.title?.trim()) {
    throw new AppError("Calendar event title is required.", { code: "INVALID_REQUEST", status: 400 });
  }
  if (!event.startDate || !event.endDate) {
    throw new AppError("Calendar events require both a start and end date.", { code: "INVALID_REQUEST", status: 400 });
  }
  if (event.endDate < event.startDate) {
    throw new AppError("Calendar event end date cannot be before the start date.", { code: "INVALID_REQUEST", status: 400 });
  }

  const users = await getUsers();
  if (event.pocUserId && !users.some((user) => user.userId === event.pocUserId)) {
    throw new AppError("Planner POC must match an existing user.", { code: "INVALID_REFERENCE", status: 409 });
  }

  if (event.parentEventId) {
    const events = await readCalendarEvents();
    if (!events.some((item) => item.eventId === event.parentEventId)) {
      throw new AppError("Parent campaign was not found for this phase.", { code: "INVALID_REFERENCE", status: 409 });
    }
  }
}

async function validateAvailabilityEntryWrite(entry: Partial<AvailabilityEntry>, users?: User[]) {
  const knownUsers = users || (await getUsers());
  if (!entry.userId || !knownUsers.some((user) => user.userId === entry.userId)) {
    throw new AppError("Availability entry must reference an existing user.", { code: "INVALID_REFERENCE", status: 409 });
  }
  if (!entry.startDate || !entry.endDate) {
    throw new AppError("Availability entries require both a start and end date.", { code: "INVALID_REQUEST", status: 400 });
  }
  if (entry.endDate < entry.startDate) {
    throw new AppError("Availability entry end date cannot be before the start date.", { code: "INVALID_REQUEST", status: 400 });
  }
}

async function syncCalendarViews() {
  if (!hasCalendarSheetsConfig()) return;
  await rebuildCalendarViews();
}

async function readCalendarEvents() {
  if (!hasCalendarSheetsConfig()) {
    return [...inMemoryCalendarEvents];
  }

  await ensureCalendarSheetSchema();
  const rows = await readCalendarEventRows();
  return rows.map(fromCalendarEventRow);
}

async function readAvailabilityEntries() {
  if (!hasCalendarSheetsConfig()) {
    return [...inMemoryAvailabilityEntries];
  }

  await ensureCalendarSheetSchema();
  const rows = await readAvailabilityEntryRows();
  return rows.map(fromAvailabilityEntryRow);
}

export async function getCalendarEvents() {
  return readCalendarEvents();
}

export async function getCalendarEventById(eventId: string) {
  const events = await readCalendarEvents();
  return events.find((event) => event.eventId === eventId) ?? null;
}

export async function createCalendarEvent(input: Partial<CalendarEvent>, meta: MutationMeta = {}) {
  void meta;
  const stamp = getDubaiTimestampParts();
  const event: CalendarEvent = {
    eventId: input.eventId || `CAL-${randomUUID().slice(0, 8).toUpperCase()}`,
    parentEventId: input.parentEventId || "",
    title: input.title || "Untitled event",
    plannerType: normalizePlannerType(input.plannerType),
    market: input.market === "KSA" ? "KSA" : "UAE",
    slotLabel: input.slotLabel || "",
    pocUserId: input.pocUserId || "",
    sourceTaskId: input.sourceTaskId || "",
    startDate: normalizeIsoLikeDate(input.startDate) || todayIso(),
    endDate: normalizeIsoLikeDate(input.endDate) || normalizeIsoLikeDate(input.startDate) || todayIso(),
    startTime: normalizeTime(input.startTime, "00:00"),
    endTime: normalizeTime(input.endTime, "23:59"),
    timeZone: input.timeZone || "Asia/Dubai",
    status: normalizeStatus(input.status),
    priority: normalizePriority(input.priority),
    note: input.note || "",
    displayMode: normalizeDisplayMode(input.displayMode),
    phaseLabel: input.phaseLabel || "",
    isAllDay: input.isAllDay ?? true,
    updatedAtIso: stamp.loggedAtIso,
  };

  await validateCalendarEventWrite(event);

  if (hasCalendarSheetsConfig()) {
    await appendCalendarEventRow(event);
  } else {
    inMemoryCalendarEvents = [event, ...inMemoryCalendarEvents];
  }

  await syncCalendarViews();
  return event;
}

export async function updateCalendarEvent(eventId: string, patch: Partial<CalendarEvent>, meta: MutationMeta = {}) {
  void meta;
  const existing = await getCalendarEventById(eventId);
  if (!existing) {
    throw new AppError(`Calendar event ${eventId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  const stamp = getDubaiTimestampParts();
  const updated: CalendarEvent = {
    ...existing,
    ...patch,
    eventId,
    plannerType: normalizePlannerType(patch.plannerType || existing.plannerType),
    market: (patch.market || existing.market) === "KSA" ? "KSA" : "UAE",
    status: normalizeStatus(patch.status || existing.status),
    priority: normalizePriority(patch.priority || existing.priority),
    displayMode: normalizeDisplayMode(patch.displayMode || existing.displayMode),
    startDate: normalizeIsoLikeDate(patch.startDate) || existing.startDate,
    endDate: normalizeIsoLikeDate(patch.endDate) || existing.endDate,
    startTime: normalizeTime(patch.startTime, existing.startTime),
    endTime: normalizeTime(patch.endTime, existing.endTime),
    updatedAtIso: stamp.loggedAtIso,
  };

  await validateCalendarEventWrite(updated);

  if (hasCalendarSheetsConfig()) {
    await updateCalendarEventRow(updated, existing.updatedAtIso);
  } else {
    inMemoryCalendarEvents = inMemoryCalendarEvents.map((event) => (event.eventId === eventId ? updated : event));
  }

  await syncCalendarViews();
  return updated;
}

export async function deleteCalendarEvent(eventId: string) {
  const existing = await getCalendarEventById(eventId);
  if (!existing) {
    throw new AppError(`Calendar event ${eventId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  if (hasCalendarSheetsConfig()) {
    await deleteCalendarEventRow(eventId, existing.updatedAtIso);
  } else {
    inMemoryCalendarEvents = inMemoryCalendarEvents.filter((event) => event.eventId !== eventId && event.parentEventId !== eventId);
  }

  await syncCalendarViews();
  return existing;
}

export async function getAvailabilityEntries() {
  return readAvailabilityEntries();
}

export async function createAvailabilityEntry(input: Partial<AvailabilityEntry>) {
  const users = await getUsers();
  const stamp = getDubaiTimestampParts();
  const matchedUser = users.find((user) => user.userId === input.userId);
  const entry: AvailabilityEntry = {
    entryId: input.entryId || `AVL-${randomUUID().slice(0, 8).toUpperCase()}`,
    userId: input.userId || "",
    entryType: normalizeAvailabilityType(input.entryType),
    startDate: normalizeIsoLikeDate(input.startDate) || todayIso(),
    endDate: normalizeIsoLikeDate(input.endDate) || normalizeIsoLikeDate(input.startDate) || todayIso(),
    note: input.note || "",
    approvalStatus: normalizeApprovalStatus(input.approvalStatus),
    market: input.market || matchedUser?.market || "UAE",
    updatedAtIso: stamp.loggedAtIso,
  };

  await validateAvailabilityEntryWrite(entry, users);

  if (hasCalendarSheetsConfig()) {
    await appendAvailabilityEntryRow(entry);
  } else {
    inMemoryAvailabilityEntries = [entry, ...inMemoryAvailabilityEntries];
  }

  await syncCalendarViews();
  return entry;
}

export async function updateAvailabilityEntry(entryId: string, patch: Partial<AvailabilityEntry>) {
  const entries = await readAvailabilityEntries();
  const existing = entries.find((entry) => entry.entryId === entryId);
  if (!existing) {
    throw new AppError(`Availability entry ${entryId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  const users = await getUsers();
  const stamp = getDubaiTimestampParts();
  const updated: AvailabilityEntry = {
    ...existing,
    ...patch,
    entryId,
    entryType: normalizeAvailabilityType(patch.entryType || existing.entryType),
    approvalStatus: normalizeApprovalStatus(patch.approvalStatus || existing.approvalStatus),
    startDate: normalizeIsoLikeDate(patch.startDate) || existing.startDate,
    endDate: normalizeIsoLikeDate(patch.endDate) || existing.endDate,
    updatedAtIso: stamp.loggedAtIso,
  };

  await validateAvailabilityEntryWrite(updated, users);

  if (hasCalendarSheetsConfig()) {
    await updateAvailabilityEntryRow(updated, existing.updatedAtIso);
  } else {
    inMemoryAvailabilityEntries = inMemoryAvailabilityEntries.map((entry) => (entry.entryId === entryId ? updated : entry));
  }

  await syncCalendarViews();
  return updated;
}

export async function deleteAvailabilityEntry(entryId: string) {
  const entries = await readAvailabilityEntries();
  const existing = entries.find((entry) => entry.entryId === entryId);
  if (!existing) {
    throw new AppError(`Availability entry ${entryId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  if (hasCalendarSheetsConfig()) {
    await deleteAvailabilityEntryRow(entryId, existing.updatedAtIso);
  } else {
    inMemoryAvailabilityEntries = inMemoryAvailabilityEntries.filter((entry) => entry.entryId !== entryId);
  }

  await syncCalendarViews();
  return existing;
}

function deriveTaskPlannerType(task: Task): CalendarEvent["plannerType"] {
  const request = task.requestType.toLowerCase();
  const text = `${task.campaignName} ${task.category} ${task.notes}`.toLowerCase();

  if (request.includes("p1") || request.includes("widget")) return "P1";
  if (["ramadan", "eid", "earth day", "national day", "white friday", "festival", "seasonal", "topical"].some((keyword) => text.includes(keyword))) {
    return "TOPICAL";
  }

  return "Q2_HW";
}

function deriveTaskCalendarStatus(task: Task): CalendarEvent["status"] {
  if (task.deploymentStatus === "Cancelled") return "blocked";
  if (task.deploymentStatus.startsWith("Delayed")) return "tentative";
  if (!task.assignedOwner) return "open_slot";
  return "confirmed";
}

function buildCalendarEventFromTask(task: Task): Partial<CalendarEvent> {
  return {
    title: task.campaignName,
    plannerType: deriveTaskPlannerType(task),
    market: task.market,
    slotLabel: task.requestType,
    pocUserId: task.assignedOwner,
    sourceTaskId: task.taskId,
    startDate: task.requestedStartDate,
    endDate: task.requestedEndDate || task.requestedStartDate,
    startTime: "00:00",
    endTime: "23:59",
    timeZone: task.market === "KSA" ? "Asia/Riyadh" : "Asia/Dubai",
    status: deriveTaskCalendarStatus(task),
    priority: task.priority,
    note: task.notes,
    displayMode: (task.requestedEndDate && task.requestedEndDate > task.requestedStartDate) ? "date_range" : "single_day",
    phaseLabel: "",
    isAllDay: true,
  };
}

export async function syncTaskCalendarEvent(task: Task, meta: MutationMeta = {}) {
  void meta;
  const events = await readCalendarEvents();
  const linked = events.find((event) => event.sourceTaskId === task.taskId && !event.parentEventId) ?? null;

  if (!task.requestedStartDate) {
    if (linked) {
      await deleteCalendarEvent(linked.eventId);
    }
    return null;
  }

  const payload = buildCalendarEventFromTask(task);
  if (linked) {
    return updateCalendarEvent(linked.eventId, payload, meta);
  }

  return createCalendarEvent(payload, meta);
}

export async function deleteTaskCalendarEvents(taskId: string) {
  const events = await readCalendarEvents();
  const linked = events.filter((event) => event.sourceTaskId === taskId);
  for (const event of linked) {
    await deleteCalendarEvent(event.eventId);
  }
}
