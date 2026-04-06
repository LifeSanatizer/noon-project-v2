import { randomUUID } from "node:crypto";
import { formatDate, getDubaiTimestampParts, subtractDays, todayIso } from "@/lib/date";
import { AppError } from "@/lib/errors";
import { demoTasks, demoUsers } from "@/lib/demo-data";
import {
  appendActivityRow,
  appendTaskRow,
  appendUserRow,
  deleteTaskRow,
  deleteUserRow,
  hasGoogleSheetsConfig,
  readActivityRows,
  readTaskRows,
  readUserRows,
  updateTaskRow,
  updateUserRow,
} from "@/lib/google-sheets";
import { buildDesignDashboard, buildManagerDashboard, buildOnsiteDashboard, enrichTask } from "@/lib/task-utils";
import type {
  ActivityAction,
  ActivityLogEntry,
  ActivityLogFieldChange,
  DesignDashboard,
  ManagerDashboard,
  OnsiteDashboard,
  Task,
  User,
} from "@/lib/types";

let inMemoryTasks = [...demoTasks];
let inMemoryUsers = [...demoUsers];
let inMemoryActivityLog: ActivityLogEntry[] = [];

type MutationMeta = {
  actor?: string;
  source?: string;
};

function getActivityRetentionDays() {
  const raw = Number(process.env.ACTIVITY_LOG_RETENTION_DAYS ?? 120);
  return Number.isFinite(raw) && raw > 0 ? raw : 120;
}

function getActivityReadLimit() {
  const raw = Number(process.env.ACTIVITY_LOG_READ_LIMIT ?? 500);
  return Number.isFinite(raw) && raw > 0 ? raw : 500;
}

function toBoolean(value: string | boolean | undefined) {
  return value === true || value === "true" || value === "TRUE" || value === "Yes";
}

function inferTimeZone(market: string) {
  const normalized = market.trim().toUpperCase();
  if (normalized === "KSA") return "Asia/Riyadh";
  if (normalized === "UAE") return "Asia/Dubai";
  return "UTC";
}

function normalizeTaskMarket(market?: string): Task["market"] {
  return market?.trim().toUpperCase() === "KSA" ? "KSA" : "UAE";
}

function normalizeAvailabilityStatus(status?: string): User["availabilityStatus"] {
  return status === "out" ? "out" : "in";
}

function normalizeIsoLikeDate(value?: string) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const slashMatch = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const left = Number(slashMatch[1]);
    const middle = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);

    const day = left > 12 ? left : middle > 12 ? middle : left;
    const month = left > 12 ? middle : middle > 12 ? left : middle;
    const parsed = new Date(Date.UTC(year, month - 1, day, 12));
    return Number.isNaN(parsed.getTime()) ? "" : formatDate(parsed);
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? "" : formatDate(parsed);
}

function stringifyChangeValue(value: unknown) {
  if (value === undefined || value === null) return "";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function parseChangedFields(raw: string) {
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is ActivityLogFieldChange => Boolean(item && typeof item.field === "string"))
      .map((item) => ({
        field: item.field,
        before: typeof item.before === "string" ? item.before : stringifyChangeValue(item.before),
        after: typeof item.after === "string" ? item.after : stringifyChangeValue(item.after),
      }));
  } catch {
    return [];
  }
}

function fromActivityRow(row: Record<string, string>): ActivityLogEntry {
  return {
    activityId: row.activityId || `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
    entityType: row.entityType === "user" ? "user" : "task",
    entityId: row.entityId || "",
    entityLabel: row.entityLabel || "",
    action: (row.action as ActivityAction) || "task_updated",
    actor: row.actor || "App",
    source: row.source || row.actor || "App",
    summary: row.summary || "",
    businessDate: normalizeIsoLikeDate(row.businessDate) || todayIso(),
    businessTime: row.businessTime || "",
    loggedAtIso: row.loggedAtIso || new Date().toISOString(),
    changedFields: parseChangedFields(row.changedFields || ""),
  };
}

const ignoredLogFields = new Set(["lastUpdatedBy", "lastUpdatedOn", "updatedAtIso"]);
const scheduleFields = new Set(["requestedStartDate", "requestedEndDate", "briefDueDate", "designExpectedDate"]);
const availabilityFields = new Set(["availabilityStatus", "outUntil", "availabilityNote"]);

function buildFieldChanges(
  previousRecord: Record<string, unknown>,
  nextRecord: Record<string, unknown>,
  includeUnchanged = false,
) {
  const keys = new Set([...Object.keys(previousRecord), ...Object.keys(nextRecord)]);

  return [...keys]
    .filter((field) => !ignoredLogFields.has(field))
    .map((field) => {
      const before = stringifyChangeValue(previousRecord[field]);
      const after = stringifyChangeValue(nextRecord[field]);
      return { field, before, after };
    })
    .filter((change) => includeUnchanged || change.before !== change.after)
    .filter((change) => change.before !== "" || change.after !== "");
}

function getTaskAction(existing: Task | null, task: Task, changes: ActivityLogFieldChange[]): ActivityAction {
  if (!existing) return "task_created";
  if (changes.some((change) => change.field === "assignedOwner")) return "task_reassigned";
  if (changes.some((change) => change.field === "snoozeUntil") && Boolean(task.snoozeUntil)) return "task_snoozed";
  if (changes.some((change) => scheduleFields.has(change.field))) return "task_schedule_updated";
  return "task_updated";
}

function getUserAction(existing: User | null, changes: ActivityLogFieldChange[]): ActivityAction {
  if (!existing) return "user_created";
  if (changes.some((change) => availabilityFields.has(change.field))) return "user_availability_updated";
  return "user_updated";
}

function summarizeTaskAction(action: ActivityAction, actor: string, task: Task) {
  if (action === "task_created") return `${actor} created task ${task.campaignName}`;
  if (action === "task_deleted") return `${actor} deleted task ${task.campaignName}`;
  if (action === "task_reassigned") return `${actor} reassigned task ${task.campaignName}`;
  if (action === "task_snoozed") return `${actor} snoozed task ${task.campaignName}`;
  if (action === "task_schedule_updated") return `${actor} updated timeline dates for ${task.campaignName}`;
  return `${actor} updated task ${task.campaignName}`;
}

function summarizeUserAction(action: ActivityAction, actor: string, user: User) {
  if (action === "user_created") return `${actor} created user ${user.name}`;
  if (action === "user_deleted") return `${actor} deleted user ${user.name}`;
  if (action === "user_availability_updated") return `${actor} updated availability for ${user.name}`;
  return `${actor} updated user ${user.name}`;
}

function validateTaskAssignments(task: Partial<Task>, users: User[]) {
  const userMap = new Map(users.map((user) => [user.userId, user]));

  if (task.assignedOwner) {
    const assigned = userMap.get(task.assignedOwner);
    if (!assigned || assigned.role !== "onsite" || !assigned.isActive) {
      throw new AppError("Assigned owner must be an active onsite user.", { code: "INVALID_REFERENCE", status: 409 });
    }
  }

  if (task.backupOwner) {
    const backup = userMap.get(task.backupOwner);
    if (!backup || backup.role !== "onsite" || !backup.isActive) {
      throw new AppError("Backup owner must be an active onsite user.", { code: "INVALID_REFERENCE", status: 409 });
    }
  }

  if (task.designOwner) {
    const designOwner = userMap.get(task.designOwner);
    if (!designOwner || !["design", "manager"].includes(designOwner.role) || !designOwner.isActive) {
      throw new AppError("Design owner must be an active design or manager user.", { code: "INVALID_REFERENCE", status: 409 });
    }
  }
}

function validateUserWrite(user: Partial<User>) {
  if (user.availabilityStatus === "out" && !user.outUntil) {
    throw new AppError("Out status requires an out-until date.", { code: "INVALID_REFERENCE", status: 409 });
  }
}

async function validateUserTaskReferences(existing: User | null, nextUser: Partial<User>) {
  const userId = existing?.userId || nextUser.userId;
  if (!userId) return;

  const tasks = await readTasks();
  const referencedTasks = tasks.filter(
    (task) => task.assignedOwner === userId || task.backupOwner === userId || task.designOwner === userId,
  );

  if (referencedTasks.length === 0) return;

  const mergedRole = nextUser.role || existing?.role;
  const mergedActive = nextUser.isActive ?? existing?.isActive ?? true;

  const blocksOnsiteAssignments = referencedTasks.some(
    (task) => (task.assignedOwner === userId || task.backupOwner === userId) && (mergedRole !== "onsite" || !mergedActive),
  );
  if (blocksOnsiteAssignments) {
    throw new AppError("This user is assigned to onsite task coverage. Reassign those tasks before changing role or deactivating.", {
      code: "INVALID_REFERENCE",
      status: 409,
    });
  }

  const blocksDesignAssignments = referencedTasks.some(
    (task) => task.designOwner === userId && (!["design", "manager"].includes(mergedRole || "") || !mergedActive),
  );
  if (blocksDesignAssignments) {
    throw new AppError("This user is assigned as a design owner. Reassign those tasks before changing role or deactivating.", {
      code: "INVALID_REFERENCE",
      status: 409,
    });
  }
}

async function appendActivity(entry: ActivityLogEntry) {
  if (hasGoogleSheetsConfig()) {
    await appendActivityRow(entry);
  } else {
    inMemoryActivityLog = [entry, ...inMemoryActivityLog];
  }
}

async function logTaskActivity(existing: Task | null, task: Task, meta: MutationMeta = {}) {
  const actor = task.lastUpdatedBy || meta.actor || meta.source || "App";
  const source = meta.source || actor;
  const changes = buildFieldChanges(existing ?? {}, task);
  const action = getTaskAction(existing, task, changes);
  const stamp = getDubaiTimestampParts();

  await appendActivity({
    activityId: `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
    entityType: "task",
    entityId: task.taskId,
    entityLabel: task.campaignName,
    action,
    actor,
    source,
    summary: summarizeTaskAction(action, actor, task),
    businessDate: stamp.businessDate,
    businessTime: stamp.businessTime,
    loggedAtIso: stamp.loggedAtIso,
    changedFields: changes,
  });
}

async function logTaskDeletion(task: Task, meta: MutationMeta = {}) {
  const actor = meta.actor || meta.source || "App";
  const source = meta.source || actor;
  const stamp = getDubaiTimestampParts();

  await appendActivity({
    activityId: `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
    entityType: "task",
    entityId: task.taskId,
    entityLabel: task.campaignName,
    action: "task_deleted",
    actor,
    source,
    summary: summarizeTaskAction("task_deleted", actor, task),
    businessDate: stamp.businessDate,
    businessTime: stamp.businessTime,
    loggedAtIso: stamp.loggedAtIso,
    changedFields: buildFieldChanges(task, {}),
  });
}

async function logUserActivity(existing: User | null, user: User, meta: MutationMeta = {}) {
  const actor = meta.actor || meta.source || "App";
  const source = meta.source || actor;
  const changes = buildFieldChanges(existing ?? {}, user);
  const action = getUserAction(existing, changes);
  const stamp = getDubaiTimestampParts();

  await appendActivity({
    activityId: `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
    entityType: "user",
    entityId: user.userId,
    entityLabel: user.name,
    action,
    actor,
    source,
    summary: summarizeUserAction(action, actor, user),
    businessDate: stamp.businessDate,
    businessTime: stamp.businessTime,
    loggedAtIso: stamp.loggedAtIso,
    changedFields: changes,
  });
}

async function logUserDeletion(user: User, meta: MutationMeta = {}) {
  const actor = meta.actor || meta.source || "App";
  const source = meta.source || actor;
  const stamp = getDubaiTimestampParts();

  await appendActivity({
    activityId: `LOG-${randomUUID().slice(0, 8).toUpperCase()}`,
    entityType: "user",
    entityId: user.userId,
    entityLabel: user.name,
    action: "user_deleted",
    actor,
    source,
    summary: summarizeUserAction("user_deleted", actor, user),
    businessDate: stamp.businessDate,
    businessTime: stamp.businessTime,
    loggedAtIso: stamp.loggedAtIso,
    changedFields: buildFieldChanges(user, {}),
  });
}

function fromTaskRow(row: Record<string, string>): Task {
  return enrichTask({
    taskId: row.taskId || `TASK-${randomUUID().slice(0, 8)}`,
    campaignName: row.campaignName || "",
    brand: row.brand || "",
    category: row.category || "",
    requestType: (row.requestType as Task["requestType"]) || "Top Carousel",
    market: normalizeTaskMarket(row.market),
    commercialRequester: row.commercialRequester || "",
    commercialReference: row.commercialReference || "",
    priority: (row.priority as Task["priority"]) || "P2",
    workflowStatus: (row.workflowStatus as Task["workflowStatus"]) || "wip",
    assignedOwner: row.assignedOwner || "",
    backupOwner: row.backupOwner || "",
    requestDate: normalizeIsoLikeDate(row.requestDate) || todayIso(),
    requestedStartDate: normalizeIsoLikeDate(row.requestedStartDate),
    requestedEndDate: normalizeIsoLikeDate(row.requestedEndDate),
    designType: (row.designType as Task["designType"]) || "No design required",
    designSlaDays: Number(row.designSlaDays || 0),
    briefDueDate: normalizeIsoLikeDate(row.briefDueDate),
    briefStatus: (row.briefStatus as Task["briefStatus"]) || "Not briefed",
    briefSentDate: normalizeIsoLikeDate(row.briefSentDate),
    designExpectedDate: normalizeIsoLikeDate(row.designExpectedDate),
    designOwner: row.designOwner || "",
    designCheckStatus: row.designCheckStatus || "",
    brandAssetsLink: row.brandAssetsLink || "",
    finalAssetsLink: row.finalAssetsLink || "",
    additionalDriveLink: row.additionalDriveLink || "",
    assetsReady: toBoolean(row.assetsReady),
    deploymentStatus: (row.deploymentStatus as Task["deploymentStatus"]) || "Not started",
    deploymentPlatforms: row.deploymentPlatforms || "",
    actualGoLiveDate: normalizeIsoLikeDate(row.actualGoLiveDate),
    actualEndDate: normalizeIsoLikeDate(row.actualEndDate),
    snoozeUntil: normalizeIsoLikeDate(row.snoozeUntil),
    notes: row.notes || "",
    lastUpdatedBy: row.lastUpdatedBy || "",
    lastUpdatedOn: row.lastUpdatedOn || "",
    updatedAtIso: row.updatedAtIso || "",
  });
}

function fromUserRow(row: Record<string, string>): User {
  return {
    userId: row.userId || `user-${randomUUID().slice(0, 8)}`,
    name: row.name || "",
    email: row.email || "",
    role: (row.role as User["role"]) || "onsite",
    market: row.market || "",
    timeZone: row.timeZone || inferTimeZone(row.market || ""),
    availabilityStatus: normalizeAvailabilityStatus(row.availabilityStatus),
    outUntil: normalizeIsoLikeDate(row.outUntil),
    availabilityNote: row.availabilityNote || "",
    isActive: toBoolean(row.isActive || "TRUE"),
    phone: row.phone || "",
    avatarUrl: row.avatarUrl || "",
    updatedAtIso: row.updatedAtIso || "",
  };
}

async function readTasks() {
  if (!hasGoogleSheetsConfig()) {
    return inMemoryTasks;
  }

  const rows = await readTaskRows();
  return rows.map(fromTaskRow);
}

async function readUsers() {
  if (!hasGoogleSheetsConfig()) {
    return inMemoryUsers;
  }

  const rows = await readUserRows();
  return rows.map(fromUserRow);
}

async function readActivityLog() {
  const retentionStart = subtractDays(todayIso(), getActivityRetentionDays() - 1);
  const limit = getActivityReadLimit();

  if (!hasGoogleSheetsConfig()) {
    return [...inMemoryActivityLog]
      .filter((entry) => entry.businessDate >= retentionStart)
      .sort((left, right) => right.loggedAtIso.localeCompare(left.loggedAtIso))
      .slice(0, limit);
  }

  const rows = await readActivityRows(limit);
  return rows
    .map(fromActivityRow)
    .filter((entry) => entry.businessDate >= retentionStart)
    .sort((left, right) => right.loggedAtIso.localeCompare(left.loggedAtIso))
    .slice(0, limit);
}

export async function getTasks() {
  return readTasks();
}

export async function getTaskById(taskId: string) {
  const tasks = await readTasks();
  return tasks.find((task) => task.taskId === taskId) ?? null;
}

export async function createTask(input: Partial<Task>, meta: MutationMeta = {}) {
  const existingTasks = await readTasks();
  if (input.taskId && existingTasks.some((task) => task.taskId === input.taskId)) {
    throw new AppError(`Task ${input.taskId} already exists.`, { code: "DUPLICATE_ID", status: 409 });
  }
  const users = await readUsers();
  validateTaskAssignments(input, users);
  const stamp = getDubaiTimestampParts();
  const task = enrichTask({
    taskId: input.taskId || `TASK-${randomUUID().slice(0, 8).toUpperCase()}`,
    campaignName: input.campaignName || "Untitled campaign",
    brand: input.brand || "",
    category: input.category || "",
    requestType: input.requestType || "Top Carousel",
    market: normalizeTaskMarket(input.market),
    commercialRequester: input.commercialRequester || "",
    commercialReference: input.commercialReference || "",
    priority: input.priority || "P2",
    workflowStatus: input.workflowStatus || "wip",
    assignedOwner: input.assignedOwner || "",
    backupOwner: input.backupOwner || "",
    requestDate: input.requestDate || todayIso(),
    requestedStartDate: input.requestedStartDate || "",
    requestedEndDate: input.requestedEndDate || "",
    designType: input.designType || "No design required",
    designSlaDays: input.designSlaDays || 0,
    briefDueDate: input.briefDueDate || "",
    briefStatus: input.briefStatus || "Not briefed",
    briefSentDate: input.briefSentDate || "",
    designExpectedDate: input.designExpectedDate || "",
    designOwner: input.designOwner || "",
    designCheckStatus: input.designCheckStatus || "Not due",
    brandAssetsLink: input.brandAssetsLink || "",
    finalAssetsLink: input.finalAssetsLink || "",
    additionalDriveLink: input.additionalDriveLink || "",
    assetsReady: Boolean(input.finalAssetsLink || input.assetsReady),
    deploymentStatus: input.deploymentStatus || "Not started",
    deploymentPlatforms: input.deploymentPlatforms || "Web + App",
    actualGoLiveDate: input.actualGoLiveDate || "",
    actualEndDate: input.actualEndDate || "",
    snoozeUntil: input.snoozeUntil || "",
    notes: input.notes || "",
    lastUpdatedBy: input.lastUpdatedBy || "App",
    lastUpdatedOn: todayIso(),
    updatedAtIso: stamp.loggedAtIso,
  });

  if (hasGoogleSheetsConfig()) {
    await appendTaskRow(task);
  } else {
    inMemoryTasks = [task, ...inMemoryTasks];
  }

  await logTaskActivity(null, task, meta);

  return task;
}

export async function updateTask(taskId: string, patch: Partial<Task>, meta: MutationMeta = {}) {
  const existing = await getTaskById(taskId);
  if (!existing) {
    throw new AppError(`Task ${taskId} not found.`, { code: "NOT_FOUND", status: 404 });
  }
  const users = await readUsers();
  validateTaskAssignments({ ...existing, ...patch }, users);
  const stamp = getDubaiTimestampParts();

  const updated = enrichTask({
    ...existing,
    ...patch,
    taskId,
    lastUpdatedOn: todayIso(),
    updatedAtIso: stamp.loggedAtIso,
  });

  if (hasGoogleSheetsConfig()) {
    await updateTaskRow(updated, existing.updatedAtIso);
  } else {
    inMemoryTasks = inMemoryTasks.map((task) => (task.taskId === taskId ? updated : task));
  }

  await logTaskActivity(existing, updated, meta);

  return updated;
}

export async function deleteTask(taskId: string, meta: MutationMeta = {}) {
  const existing = await getTaskById(taskId);
  if (!existing) {
    throw new AppError(`Task ${taskId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  if (hasGoogleSheetsConfig()) {
    await deleteTaskRow(taskId, existing.updatedAtIso);
  } else {
    inMemoryTasks = inMemoryTasks.filter((task) => task.taskId !== taskId);
  }

  await logTaskDeletion(existing, meta);

  return existing;
}

export async function getUsers() {
  return readUsers();
}

export async function getUserById(userId: string) {
  const users = await readUsers();
  return users.find((user) => user.userId === userId) ?? null;
}

export async function createUser(input: Partial<User>, meta: MutationMeta = {}) {
  validateUserWrite(input);
  const existingUsers = await readUsers();
  if (input.userId && existingUsers.some((user) => user.userId === input.userId)) {
    throw new AppError(`User ${input.userId} already exists.`, { code: "DUPLICATE_ID", status: 409 });
  }
  if (input.email && existingUsers.some((user) => user.email.toLowerCase() === input.email!.toLowerCase())) {
    throw new AppError(`User email ${input.email} already exists.`, { code: "DUPLICATE_EMAIL", status: 409 });
  }
  const stamp = getDubaiTimestampParts();
  const user: User = {
    userId: input.userId || `user-${randomUUID().slice(0, 8)}`,
    name: input.name || "New user",
    email: input.email || "",
    role: input.role || "onsite",
    market: input.market || "UAE",
    timeZone: input.timeZone || inferTimeZone(input.market || "UAE"),
    availabilityStatus: input.availabilityStatus || "in",
    outUntil: input.outUntil || "",
    availabilityNote: input.availabilityNote || "",
    isActive: input.isActive ?? true,
    phone: input.phone || "",
    avatarUrl: input.avatarUrl || "",
    updatedAtIso: stamp.loggedAtIso,
  };

  if (hasGoogleSheetsConfig()) {
    await appendUserRow(user);
  } else {
    inMemoryUsers = [...inMemoryUsers, user];
  }

  await logUserActivity(null, user, meta);

  return user;
}

export async function updateUser(userId: string, patch: Partial<User>, meta: MutationMeta = {}) {
  const users = await readUsers();
  const existing = users.find((user) => user.userId === userId);
  if (!existing) {
    throw new AppError(`User ${userId} not found.`, { code: "NOT_FOUND", status: 404 });
  }
  if (patch.email && users.some((user) => user.userId !== userId && user.email.toLowerCase() === patch.email!.toLowerCase())) {
    throw new AppError(`User email ${patch.email} already exists.`, { code: "DUPLICATE_EMAIL", status: 409 });
  }
  validateUserWrite({ ...existing, ...patch });
  await validateUserTaskReferences(existing, patch);
  const stamp = getDubaiTimestampParts();

  const updated = {
    ...existing,
    ...patch,
    userId,
    updatedAtIso: stamp.loggedAtIso,
  };

  if (hasGoogleSheetsConfig()) {
    await updateUserRow(updated, existing.updatedAtIso);
  } else {
    inMemoryUsers = inMemoryUsers.map((user) => (user.userId === userId ? updated : user));
  }

  await logUserActivity(existing, updated, meta);

  return updated;
}

export async function deleteUser(userId: string, meta: MutationMeta = {}) {
  const users = await readUsers();
  const existing = users.find((user) => user.userId === userId);
  if (!existing) {
    throw new AppError(`User ${userId} not found.`, { code: "NOT_FOUND", status: 404 });
  }

  await validateUserTaskReferences(existing, { isActive: false, role: existing.role });

  if (hasGoogleSheetsConfig()) {
    await deleteUserRow(userId, existing.updatedAtIso);
  } else {
    inMemoryUsers = inMemoryUsers.filter((user) => user.userId !== userId);
  }

  await logUserDeletion(existing, meta);

  return existing;
}

export async function getActivityLog() {
  return readActivityLog();
}

export async function getManagerDashboard(): Promise<ManagerDashboard> {
  const [tasks, users] = await Promise.all([readTasks(), readUsers()]);
  return buildManagerDashboard(tasks, users);
}

export async function getOnsiteDashboard(ownerId: string): Promise<OnsiteDashboard | null> {
  const [tasks, owner] = await Promise.all([readTasks(), getUserById(ownerId)]);
  if (!owner) return null;
  return buildOnsiteDashboard(tasks, owner);
}

export async function getDesignDashboard(): Promise<DesignDashboard> {
  const tasks = await readTasks();
  return buildDesignDashboard(tasks);
}
