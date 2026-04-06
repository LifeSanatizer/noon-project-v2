import { AppError } from "@/lib/errors";
import { ACTIVITY_HEADERS, TASK_HEADERS, USER_HEADERS } from "@/lib/sheet-schema";
import type { ActivityLogEntry, Task, User } from "@/lib/types";

type SheetKind = "tasks" | "users" | "activity";

type AppsScriptAction =
  | "health"
  | "ensureSchema"
  | "readTasks"
  | "readUsers"
  | "readActivity"
  | "appendTask"
  | "updateTask"
  | "deleteTask"
  | "appendUser"
  | "updateUser"
  | "deleteUser"
  | "appendActivity"
  | "archiveActivity";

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

type AppsScriptHealth = {
  mode: "apps-script";
  spreadsheetReachable: boolean;
  sheets: Record<SheetKind, boolean>;
  sheetNames: Record<SheetKind, string>;
  retentionDays: number;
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

export function hasGoogleSheetsConfig() {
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

    throw new AppError("Apps Script request failed.", { code: "APPS_SCRIPT_REQUEST_FAILED", status: status || 502 });
  }
}

async function callAppsScript<T>(action: AppsScriptAction, payload?: Record<string, unknown>) {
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

function getSheetName(kind: SheetKind) {
  if (kind === "tasks") return getEnv("GOOGLE_TASKS_SHEET_NAME", "Tasks");
  if (kind === "users") return getEnv("GOOGLE_USERS_SHEET_NAME", "Users");
  return getEnv("GOOGLE_ACTIVITY_SHEET_NAME", "Activity");
}

export async function getGoogleSheetsReadiness() {
  if (!hasGoogleSheetsConfig()) {
    return {
      ok: true,
      mode: "demo" as const,
      spreadsheetReachable: false,
      sheets: {
        tasks: false,
        users: false,
        activity: false,
      },
    };
  }

  const health = await withAppsScriptRetry(() => callAppsScript<AppsScriptHealth>("health"));

  return {
    ok: Boolean(health.spreadsheetReachable && health.sheets.tasks && health.sheets.users),
    mode: health.mode,
    spreadsheetReachable: health.spreadsheetReachable,
    sheets: health.sheets,
    sheetNames: health.sheetNames,
    retentionDays: health.retentionDays,
  };
}

export async function ensureSheetSchema() {
  if (!hasGoogleSheetsConfig()) return null;

  return withAppsScriptRetry(() =>
    callAppsScript("ensureSchema", {
      taskHeaders: TASK_HEADERS,
      userHeaders: USER_HEADERS,
      activityHeaders: ACTIVITY_HEADERS,
      taskSheetName: getSheetName("tasks"),
      userSheetName: getSheetName("users"),
      activitySheetName: getSheetName("activity"),
    }),
  );
}

export async function readTaskRows() {
  const data = await withAppsScriptRetry(() => callAppsScript<{ rows: Record<string, string>[] }>("readTasks"));
  return normalizeRows(data.rows);
}

export async function readUserRows() {
  const data = await withAppsScriptRetry(() => callAppsScript<{ rows: Record<string, string>[] }>("readUsers"));
  return normalizeRows(data.rows);
}

export async function readActivityRows(limit?: number) {
  const data = await withAppsScriptRetry(() => callAppsScript<{ rows: Record<string, string>[] }>("readActivity", { limit }));
  return normalizeRows(data.rows);
}

export async function appendTaskRow(task: Task) {
  await withAppsScriptRetry(() => callAppsScript("appendTask", { task }));
}

export async function updateTaskRow(task: Task, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("updateTask", { task, expectedUpdatedAtIso }));
}

export async function deleteTaskRow(taskId: string, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("deleteTask", { taskId, expectedUpdatedAtIso }));
}

export async function appendUserRow(user: User) {
  await withAppsScriptRetry(() => callAppsScript("appendUser", { user }));
}

export async function updateUserRow(user: User, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("updateUser", { user, expectedUpdatedAtIso }));
}

export async function deleteUserRow(userId: string, expectedUpdatedAtIso?: string) {
  await withAppsScriptRetry(() => callAppsScript("deleteUser", { userId, expectedUpdatedAtIso }));
}

export async function appendActivityRow(entry: ActivityLogEntry) {
  await withAppsScriptRetry(() => callAppsScript("appendActivity", { entry }));
}

export async function archiveActivityRows() {
  return withAppsScriptRetry(() => callAppsScript("archiveActivity"));
}
