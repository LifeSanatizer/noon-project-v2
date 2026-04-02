import { addDays, compareIsoDates, isBeforeDay, isSameDay, subtractDays, todayIso } from "@/lib/date";
import type {
  BriefStatus,
  DesignDashboard,
  DesignType,
  ManagerDashboard,
  OnsiteDashboard,
  Task,
  User,
} from "@/lib/types";

export type ManagerPrimarySection =
  | "goLiveToday"
  | "goLiveTomorrow"
  | "goLiveNext7Days"
  | "briefsDueToday"
  | "overdueBriefs"
  | "designChecksToday";

const designSlaByType: Record<DesignType, number> = {
  "No design required": 0,
  Banners: 3,
  "P1 widgets": 4,
  "Homepage widgets": 4,
  "Full page + HW + banners": 5,
};

export function getDesignSlaDays(designType: DesignType) {
  return designSlaByType[designType] ?? 0;
}

export function enrichTask(task: Task): Task {
  const designSlaDays = task.designSlaDays || getDesignSlaDays(task.designType);
  const briefDueDate =
    task.designType === "No design required" || !task.requestedStartDate
      ? ""
      : task.briefDueDate || subtractDays(task.requestedStartDate, designSlaDays);
  const briefStatus: BriefStatus =
    task.designType === "No design required"
      ? "Not needed"
      : task.briefSentDate
        ? task.finalAssetsLink
          ? "Design done"
          : "Briefed"
        : task.briefStatus || "Not briefed";
  const designExpectedDate =
    task.briefSentDate && designSlaDays > 0
      ? task.designExpectedDate || addDays(task.briefSentDate, designSlaDays)
      : "";

  return {
    ...task,
    designSlaDays,
    briefDueDate,
    briefStatus,
    designExpectedDate,
    assetsReady: Boolean(task.finalAssetsLink || task.assetsReady),
    lastUpdatedOn: task.lastUpdatedOn || todayIso(),
  };
}

export function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) => {
    const byStart = compareIsoDates(a.requestedStartDate, b.requestedStartDate);
    if (byStart !== 0) return byStart;
    return a.campaignName.localeCompare(b.campaignName);
  });
}

export function isActiveTask(task: Task) {
  return !["Completed", "Cancelled"].includes(task.deploymentStatus);
}

export function isSnoozed(task: Task, today = todayIso()) {
  return Boolean(task.snoozeUntil && task.snoozeUntil > today);
}

function isDelayed(task: Task) {
  return task.deploymentStatus.startsWith("Delayed");
}

function needsBrief(task: Task) {
  return task.designType !== "No design required" && !task.briefSentDate;
}

function needsDesignCheck(task: Task) {
  return Boolean(task.designExpectedDate && !task.finalAssetsLink);
}

export function isUserOutToday(user: User, today = todayIso()) {
  if (user.availabilityStatus !== "out") return false;
  if (!user.outUntil) return true;
  return user.outUntil >= today;
}

export function getManagerPrimarySection(task: Task, today = todayIso()): ManagerPrimarySection | null {
  const tomorrow = addDays(today, 1);
  const nextWeekEnd = addDays(today, 7);

  if (isSameDay(task.requestedStartDate, today)) {
    return "goLiveToday";
  }

  if (isSameDay(task.requestedStartDate, tomorrow)) {
    return "goLiveTomorrow";
  }

  if (Boolean(task.requestedStartDate) && task.requestedStartDate > tomorrow && task.requestedStartDate <= nextWeekEnd) {
    return "goLiveNext7Days";
  }

  if (needsBrief(task) && isSameDay(task.briefDueDate, today)) {
    return "briefsDueToday";
  }

  if (needsBrief(task) && isBeforeDay(task.briefDueDate, today)) {
    return "overdueBriefs";
  }

  if (needsDesignCheck(task) && isSameDay(task.designExpectedDate, today)) {
    return "designChecksToday";
  }

  return null;
}

export function getManagerPrimarySectionLabel(section: ManagerPrimarySection | null) {
  if (section === "goLiveToday") return "Go live today";
  if (section === "goLiveTomorrow") return "Go live tomorrow";
  if (section === "goLiveNext7Days") return "Next 7 days";
  if (section === "briefsDueToday") return "Briefs due today";
  if (section === "overdueBriefs") return "Overdue briefs";
  if (section === "designChecksToday") return "Design checks today";
  return "Other active work";
}

export function buildManagerDashboard(tasks: Task[], users: User[]): ManagerDashboard {
  const today = todayIso();
  const active = tasks.filter(isActiveTask);
  const outTodayUsers = users.filter((user) => user.role === "onsite" && isUserOutToday(user, today));
  const outTodayUserIds = new Set(outTodayUsers.map((user) => user.userId));
  const primarySectionByTaskId = new Map(active.map((task) => [task.taskId, getManagerPrimarySection(task, today)]));

  const goLiveToday = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "goLiveToday"));
  const goLiveTomorrow = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "goLiveTomorrow"));
  const goLiveNext7Days = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "goLiveNext7Days"));
  const briefsDueToday = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "briefsDueToday"));
  const overdueBriefs = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "overdueBriefs"));
  const designChecksToday = sortTasks(active.filter((task) => primarySectionByTaskId.get(task.taskId) === "designChecksToday"));
  const delayedOrSnoozed = sortTasks(active.filter((task) => isDelayed(task) || isSnoozed(task, today)));
  const unassigned = sortTasks(active.filter((task) => !task.assignedOwner));
  const impactedCoverage = sortTasks(
    active.filter(
      (task) =>
        outTodayUserIds.has(task.assignedOwner) &&
        (isSameDay(task.requestedStartDate, today) || (needsBrief(task) && isSameDay(task.briefDueDate, today))),
    ),
  );

  return {
    counts: {
      goLiveToday: goLiveToday.length,
      goLiveTomorrow: goLiveTomorrow.length,
      goLiveNext7Days: goLiveNext7Days.length,
      briefsDueToday: briefsDueToday.length,
      overdueBriefs: overdueBriefs.length,
      designChecksToday: designChecksToday.length,
      delayedOrSnoozed: delayedOrSnoozed.length,
      unassigned: unassigned.length,
      outToday: outTodayUsers.length,
      impactedCoverage: impactedCoverage.length,
    },
    sections: {
      goLiveToday,
      goLiveTomorrow,
      goLiveNext7Days,
      briefsDueToday,
      overdueBriefs,
      designChecksToday,
      delayedOrSnoozed,
      unassigned,
      impactedCoverage,
    },
    outTodayUsers,
  };
}

export function buildOnsiteDashboard(tasks: Task[], owner: User): OnsiteDashboard {
  const today = todayIso();
  const ownerTasks = tasks.filter((task) => task.assignedOwner === owner.userId);
  const pastProjects = [...ownerTasks]
    .filter(
      (task) =>
        task.deploymentStatus === "Completed" ||
        task.deploymentStatus === "Cancelled" ||
        Boolean(task.actualEndDate) ||
        (Boolean(task.requestedEndDate) && task.requestedEndDate < today),
    )
    .sort((a, b) => compareIsoDates(b.requestedStartDate, a.requestedStartDate));

  return {
    owner,
    myGoLiveToday: sortTasks(
      ownerTasks.filter((task) => isActiveTask(task) && isSameDay(task.requestedStartDate, today)),
    ),
    myBriefToday: sortTasks(ownerTasks.filter((task) => needsBrief(task) && isSameDay(task.briefDueDate, today))),
    upcoming: sortTasks(
      ownerTasks.filter(
        (task) =>
          isActiveTask(task) &&
          !isSnoozed(task, today) &&
          Boolean(task.requestedStartDate) &&
          task.requestedStartDate > today,
      ),
    ).slice(0, 10),
    readyToDeploy: sortTasks(
      ownerTasks.filter(
        (task) =>
          isActiveTask(task) &&
          !isSnoozed(task, today) &&
          Boolean(task.finalAssetsLink) &&
          ["Ready to deploy", "Go live today", "Not started"].includes(task.deploymentStatus),
      ),
    ),
    pastProjects,
  };
}

export function buildDesignDashboard(tasks: Task[]): DesignDashboard {
  const today = todayIso();
  const pendingAssets = sortTasks(
    tasks.filter(
      (task) => task.designType !== "No design required" && Boolean(task.briefSentDate) && !task.finalAssetsLink,
    ),
  );

  return {
    pendingAssets,
    checksToday: pendingAssets.filter((task) => isSameDay(task.designExpectedDate, today)),
  };
}
