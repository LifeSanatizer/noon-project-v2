import { AppError } from "@/lib/errors";
import { AVAILABILITY_ENTRY_HEADERS, CALENDAR_EVENT_HEADERS } from "@/lib/calendar-sheet-schema";
import type { AvailabilityEntry, CalendarEvent } from "@/lib/calendar-types";

type CalendarSheetKind = "plannerEvents" | "availabilityEntries";

type CalendarAppsScriptAction =
  | "ensureCalendarSchema"
  | "readPlannerEvents"
  | "appendPlannerEvent"
  | "updatePlannerEvent"
  | "deletePlannerEvent"
  | "readAvailabilityEntries"
  | "appendAvailabilityEntry"
  | "updateAvailabilityEntry"
  | "deleteAvailabilityEntry"
  | "rebuildCalendarViews";

type AppsScriptError = {
  code?: string;
  message?: string;
  status?: number;
};

type AppsScriptResponse<T> = {
  ok: boolean;
  data?: T;
  error?: AppsScriptError;
};

function getEnv(name: string, fallback = "") {
  return process.env[name] ?? fallback;
}

function getAppsScriptUrl() {
  const value = getEnv("APPS_SCRIPT_WEB_APP_URL");
  if (!value) {
    throw new AppError("Missing APPS_SCRIPT_WEB_APP_URL.", { code: "MISSING_CONFIG", status: 500 });
  }

  return value;
}

function getAppsScriptSecret() {
  const value = getEnv("APPS_SCRIPT_SHARED_SECRET");
  if (!value) {
    throw new AppError("Missing APPS_SCRIPT_SHARED_SECRET.", { code: "MISSING_CONFIG", status: 500 });
  }

  return value;
}

function getAppsScriptTimeoutMs() {
  const raw = Number(getEnv("APPS_SCRIPT_TIMEOUT_MS", "15000"));
  return Number.isFinite(raw) && raw > 0 ? raw : 15000;
}

function hasCalendarSheetsConfig() {
  return Boolean(getEnv("APPS_SCRIPT_WEB_APP_URL") && getEnv("APPS_SCRIPT_SHARED_SECRET"));
}

async function withAppsScriptRetry<T>(operation: () => Promise<T>, attempt = 0): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    const status = Number(
      (error as { status?: number; code?: number; cause?: { status?: number } }).status ??
        (error as { status?: number; code?: number; cause?: { status?: number } }).code ??
        (error as { status?: number; code?: number; cause?: { status?: number } }).cause?.status ??
        0,
    );

    if ((status === 429 || status >= 500 || status === 0) && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
      return withAppsScriptRetry(operation, attempt + 1);
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError("Apps Script calendar request failed.", { code: "APPS_SCRIPT_REQUEST_FAILED", status: status || 502 });
  }
}

async function callAppsScript<T>(action: CalendarAppsScriptAction, payload?: Record<string, unknown>) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), getAppsScriptTimeoutMs());

  try {
    const response = await fetch(getAppsScriptUrl(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        secret: getAppsScriptSecret(),
        action,
        payload: payload ?? {},
      }),
      cache: "no-store",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new AppError("Apps Script bridge returned a transport error.", {
        code: "APPS_SCRIPT_HTTP_ERROR",
        status: response.status,
      });
    }

    const body = (await response.json()) as AppsScriptResponse<T>;
    if (!body.ok) {
      if (body.error?.code === "UNKNOWN_ACTION") {
        throw new AppError("Apps Script deployment is out of date. Redeploy the web app so it includes the latest action handlers.", {
          code: body.error.code,
          status: body.error.status || 502,
        });
      }

      throw new AppError(body.error?.message || "Apps Script action failed.", {
        code: body.error?.code || "APPS_SCRIPT_ACTION_FAILED",
        status: body.error?.status || 502,
      });
    }

    return body.data as T;
  } catch (error) {
    if ((error as { name?: string }).name === "AbortError") {
      throw new AppError("Apps Script bridge timed out.", { code: "APPS_SCRIPT_TIMEOUT", status: 504 });
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeRows(rows: unknown) {
  if (!Array.isArray(rows)) return [];

  return rows
    .filter((row): row is Record<string, string> => Boolean(row && typeof row === "object"))
    .map((row) =>
      Object.entries(row).reduce<Record<string, string>>((record, [key, value]) => {
        record[key] = typeof value === "string" ? value : String(value ?? "");
        return record;
      }, {}),
    );
}

function getSheetName(kind: CalendarSheetKind) {
  if (kind === "plannerEvents") return getEnv("GOOGLE_PLANNER_EVENTS_SHEET_NAME", "PlannerEventsRaw");
  return getEnv("GOOGLE_AVAILABILITY_ENTRIES_SHEET_NAME", "AvailabilityRaw");
}

export async function ensureCalendarSheetSchema() {
  if (!hasCalendarSheetsConfig()) return null;

  return withAppsScriptRetry(() =>
    callAppsScript("ensureCalendarSchema", {
      plannerEventHeaders: CALENDAR_EVENT_HEADERS,
      availabilityEntryHeaders: AVAILABILITY_ENTRY_HEADERS,
      plannerEventsSheetName: getSheetName("plannerEvents"),
      availabilityEntriesSheetName: getSheetName("availabilityEntries"),
    }),
  );
}

export async function readCalendarEventRows() {
  if (!hasCalendarSheetsConfig()) return [];
  const data = await withAppsScriptRetry(() => callAppsScript<{ rows: Record<string, string>[] }>("readPlannerEvents"));
  return normalizeRows(data.rows);
}

export async function appendCalendarEventRow(event: CalendarEvent) {
  await withAppsScriptRetry(() => callAppsScript("appendPlannerEvent", { event }));
}

export async function updateCalendarEventRow(event: CalendarEvent, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("updatePlannerEvent", { event, expectedUpdatedAtIso }));
}

export async function deleteCalendarEventRow(eventId: string, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("deletePlannerEvent", { eventId, expectedUpdatedAtIso }));
}

export async function readAvailabilityEntryRows() {
  if (!hasCalendarSheetsConfig()) return [];
  const data = await withAppsScriptRetry(() => callAppsScript<{ rows: Record<string, string>[] }>("readAvailabilityEntries"));
  return normalizeRows(data.rows);
}

export async function appendAvailabilityEntryRow(entry: AvailabilityEntry) {
  await withAppsScriptRetry(() => callAppsScript("appendAvailabilityEntry", { entry }));
}

export async function updateAvailabilityEntryRow(entry: AvailabilityEntry, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("updateAvailabilityEntry", { entry, expectedUpdatedAtIso }));
}

export async function deleteAvailabilityEntryRow(entryId: string, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("deleteAvailabilityEntry", { entryId, expectedUpdatedAtIso }));
}

export async function rebuildCalendarViews() {
  if (!hasCalendarSheetsConfig()) return null;
  return withAppsScriptRetry(() => callAppsScript("rebuildCalendarViews"));
}
