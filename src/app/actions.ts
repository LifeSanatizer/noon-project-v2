"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, requireRoleAccess } from "@/lib/auth/server";
import { getDefaultPathForSession, getRolePassword, SESSION_COOKIE_NAME } from "@/lib/auth/shared";
import { addDays, todayIso } from "@/lib/date";
import { deleteTaskCalendarEvents, syncTaskCalendarEvent } from "@/lib/calendar-store";
import { createTask, createUser, deleteTask, deleteUser, getUsers, updateTask, updateUser } from "@/lib/store";
import type { Role } from "@/lib/types";
import {
  availabilityUpdateSchema,
  coverageActionSchema,
  getValidationErrorMessage,
  signInSchema,
  taskCreateSchema,
  taskUpdateSchema,
  userCreateSchema,
  userUpdateSchema,
} from "@/lib/validation";

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function getActorLabel(session: { role: Role; userName?: string }) {
  if (session.userName) return session.userName;
  if (session.role === "manager") return "Manager";
  if (session.role === "design") return "Design";
  return "Onsite";
}

function getDriveLinks(formData: FormData) {
  return ["brandAssetsLink", "additionalDriveLink1", "additionalDriveLink2", "additionalDriveLink3"]
    .map((key) => getString(formData, key))
    .filter(Boolean)
    .join("\n");
}

export async function signInAction(formData: FormData) {
  const parsed = signInSchema.safeParse({
    role: getString(formData, "role"),
    userId: getString(formData, "userId"),
    password: getString(formData, "password"),
    next: getString(formData, "next"),
  });

  if (!parsed.success) {
    redirect("/login?error=invalid");
  }

  const { role, userId, password, next: nextPath } = parsed.data;
  const expectedPassword = getRolePassword(role);

  if (!expectedPassword || password !== expectedPassword) {
    redirect("/login?error=invalid");
  }

  const users = await getUsers();
  const activeUsersForRole = users.filter((user) => user.role === role && user.isActive);
  const selectedUser = userId ? activeUsersForRole.find((user) => user.userId === userId) ?? null : null;

  if ((activeUsersForRole.length > 0 && !selectedUser) || (userId && !selectedUser)) {
    redirect("/login?error=invalid");
  }

  await createSession(role, {
    userId: selectedUser?.userId,
    userName: selectedUser?.name,
  });

  redirect(nextPath || getDefaultPathForSession({ role, userId: selectedUser?.userId }));
}

export async function signOutAction() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  redirect("/login");
}

export async function createTaskAction(formData: FormData) {
  const session = await requireRoleAccess(["manager"]);
  const actor = getActorLabel(session);
  const parsed = taskCreateSchema.safeParse({
    campaignName: getString(formData, "campaignName"),
    brand: getString(formData, "brand"),
    category: getString(formData, "category"),
    requestType: getString(formData, "requestType"),
    market: getString(formData, "market"),
    priority: getString(formData, "priority") || "P2",
    workflowStatus: getString(formData, "workflowStatus") || "wip",
    assignedOwner: getString(formData, "assignedOwner"),
    backupOwner: getString(formData, "backupOwner"),
    requestedStartDate: getString(formData, "requestedStartDate"),
    requestedEndDate: getString(formData, "requestedEndDate"),
    commercialRequester: getString(formData, "commercialRequester"),
    brandAssetsLink: getDriveLinks(formData),
    notes: getString(formData, "notes"),
    lastUpdatedBy: actor,
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  const task = await createTask(parsed.data, { actor, source: "Manager dashboard form" });
  await syncTaskCalendarEvent(task, { actor });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/calendar");
  redirect(`/tasks/${task.taskId}`);
}

export async function updateTaskAction(taskId: string, formData: FormData) {
  const session = await requireRoleAccess(["manager", "onsite", "design"]);
  const actor = getActorLabel(session);
  const parsed = taskUpdateSchema.safeParse({
    campaignName: getString(formData, "campaignName"),
    brand: getString(formData, "brand"),
    category: getString(formData, "category"),
    requestType: getString(formData, "requestType"),
    market: getString(formData, "market"),
    priority: getString(formData, "priority"),
    workflowStatus: getString(formData, "workflowStatus"),
    assignedOwner: getString(formData, "assignedOwner"),
    backupOwner: getString(formData, "backupOwner"),
    requestedStartDate: getString(formData, "requestedStartDate"),
    requestedEndDate: getString(formData, "requestedEndDate"),
    briefSentDate: getString(formData, "briefSentDate"),
    deploymentStatus: getString(formData, "deploymentStatus") as
      | "Not started"
      | "Ready to deploy"
      | "Go live today"
      | "Live"
      | "Completed"
      | "Cancelled"
      | "Paused"
      | "Delayed - stock"
      | "Delayed - brand"
      | "Delayed - other",
    designOwner: getString(formData, "designOwner"),
    finalAssetsLink: getString(formData, "finalAssetsLink"),
    brandAssetsLink: getDriveLinks(formData),
    additionalDriveLink: getString(formData, "additionalDriveLink"),
    actualGoLiveDate: getString(formData, "actualGoLiveDate"),
    actualEndDate: getString(formData, "actualEndDate"),
    snoozeUntil: getString(formData, "snoozeUntil"),
    notes: getString(formData, "notes"),
    lastUpdatedBy: actor,
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  const task = await updateTask(taskId, parsed.data, { actor, source: "Task detail form" });
  await syncTaskCalendarEvent(task, { actor });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/calendar");
  revalidatePath("/design");
  revalidatePath(`/tasks/${taskId}`);
  revalidatePath("/onsite/[ownerId]", "page");
  redirect(`/tasks/${taskId}`);
}

export async function deleteTaskAction(taskId: string) {
  const session = await requireRoleAccess(["manager"]);
  await deleteTask(taskId, { actor: getActorLabel(session), source: "Task detail delete" });
  await deleteTaskCalendarEvents(taskId);

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/calendar");
  revalidatePath("/design");
  revalidatePath("/onsite");
  revalidatePath("/onsite/[ownerId]", "page");
  redirect("/manager");
}

export async function createUserAction(formData: FormData) {
  const session = await requireRoleAccess(["manager"]);
  const actor = getActorLabel(session);
  const parsed = userCreateSchema.safeParse({
    name: getString(formData, "name"),
    email: getString(formData, "email"),
    role: getString(formData, "role") || "onsite",
    market: getString(formData, "market"),
    timeZone: getString(formData, "timeZone"),
    phone: getString(formData, "phone"),
    avatarUrl: getString(formData, "avatarUrl"),
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  await createUser(parsed.data, { actor, source: "Manager dashboard form" });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/login");
  revalidatePath("/design");
  revalidatePath("/onsite/[ownerId]", "page");
}

export async function updateUserAction(userId: string, formData: FormData) {
  const session = await requireRoleAccess(["manager"]);
  const actor = getActorLabel(session);
  const parsed = userUpdateSchema.safeParse({
    name: getString(formData, "name"),
    email: getString(formData, "email"),
    role: getString(formData, "role"),
    market: getString(formData, "market"),
    timeZone: getString(formData, "timeZone"),
    phone: getString(formData, "phone"),
    avatarUrl: getString(formData, "avatarUrl"),
    isActive: getString(formData, "isActive") === "true",
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  await updateUser(userId, parsed.data, { actor, source: "Manager user management" });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/login");
  revalidatePath("/design");
  revalidatePath("/onsite/[ownerId]", "page");
}

export async function deleteUserAction(userId: string) {
  const session = await requireRoleAccess(["manager"]);

  if (session.userId && session.userId === userId) {
    throw new Error("You cannot delete the manager profile currently signed in.");
  }

  await deleteUser(userId, { actor: getActorLabel(session), source: "Manager user management" });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/login");
  revalidatePath("/design");
  revalidatePath("/onsite/[ownerId]", "page");
}

export async function updateUserAvailabilityAction(userId: string, actor: string, formData: FormData) {
  const session = await requireRoleAccess(actor === "Manager" ? ["manager"] : ["manager", "onsite"]);
  const availabilityStatus = getString(formData, "availabilityStatus") || "in";
  const parsed = availabilityUpdateSchema.safeParse({
    availabilityStatus,
    outUntil: availabilityStatus === "out" ? getString(formData, "outUntil") || todayIso() : "",
    availabilityNote: availabilityStatus === "out" ? getString(formData, "availabilityNote") : "",
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  const actorLabel = getActorLabel(session);

  await updateUser(userId, {
    availabilityStatus: parsed.data.availabilityStatus,
    outUntil: parsed.data.outUntil,
    availabilityNote: parsed.data.availabilityNote,
  }, {
    actor: actorLabel,
    source: session.role === "manager" ? "Manager availability panel" : "Onsite availability panel",
  });

  revalidatePath("/");
  revalidatePath("/manager");
  revalidatePath("/onsite");
  revalidatePath(`/onsite/${userId}`);
}

export async function updateTaskCoverageAction(taskId: string, formData: FormData) {
  const session = await requireRoleAccess(["manager"]);
  const actor = getActorLabel(session);
  const parsed = coverageActionSchema.safeParse({
    reassignedOwner: getString(formData, "reassignedOwner"),
    holdDays: getString(formData, "holdDays") || "0",
  });

  if (!parsed.success) {
    throw new Error(getValidationErrorMessage(parsed.error));
  }

  const reassignedOwner = parsed.data.reassignedOwner;
  const holdDays = parsed.data.holdDays;
  const today = todayIso();

  const patch: Parameters<typeof updateTask>[1] = {
    lastUpdatedBy: actor,
  };

  if (reassignedOwner) {
    patch.assignedOwner = reassignedOwner;
    patch.snoozeUntil = "";
  } else if (holdDays > 0) {
    patch.snoozeUntil = addDays(today, holdDays);
    patch.deploymentStatus = "Delayed - other";
  }

  if (!reassignedOwner && holdDays <= 0) {
    return;
  }

  const task = await updateTask(taskId, patch, { actor, source: "Coverage panel" });
  await syncTaskCalendarEvent(task, { actor });

  revalidatePath("/manager");
  revalidatePath("/calendar");
  revalidatePath(`/tasks/${taskId}`);
}
