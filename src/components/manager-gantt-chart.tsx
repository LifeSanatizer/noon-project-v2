"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarRange, GripHorizontal, ListFilter, LoaderCircle } from "lucide-react";
import { addDays, todayIso } from "@/lib/date";
import { markets } from "@/lib/types";
import {
  getManagerPrimarySection,
  getManagerPrimarySectionLabel,
  isActiveTask,
  sortTasks,
  type ManagerPrimarySection,
} from "@/lib/task-utils";
import type { Task as AppTask, User } from "@/lib/types";

type ManagerGanttChartProps = {
  tasks: AppTask[];
  users: User[];
};

type PlannerViewMode = "day" | "week" | "month";
type DragKind = "moveCampaign" | "resizeCampaignStart" | "resizeCampaignEnd" | "moveBrief" | "moveDesign";
type DragState = {
  taskId: string;
  kind: DragKind;
  startClientX: number;
  startScrollLeft: number;
  baseTask: AppTask;
};

const viewModeOptions: Array<{ label: string; value: PlannerViewMode }> = [
  { label: "Day", value: "day" },
  { label: "Week", value: "week" },
  { label: "Month", value: "month" },
];

const dayWidthByViewMode: Record<PlannerViewMode, number> = {
  day: 56,
  week: 34,
  month: 18,
};

const managerPrimarySectionOptions: Array<{ value: ManagerPrimarySection | "other" | "all"; label: string }> = [
  { value: "all", label: "All work" },
  { value: "goLiveToday", label: "Go live today" },
  { value: "goLiveTomorrow", label: "Go live tomorrow" },
  { value: "goLiveNext7Days", label: "Next 7 days" },
  { value: "briefsDueToday", label: "Briefs due today" },
  { value: "overdueBriefs", label: "Overdue briefs" },
  { value: "designChecksToday", label: "Design checks today" },
  { value: "other", label: "Other active work" },
];

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
});

function parseIsoDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function isIsoDate(value?: string) {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function diffDays(startIso: string, endIso: string) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  const utcStart = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const utcEnd = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((utcEnd - utcStart) / (24 * 60 * 60 * 1000));
}

function getCampaignEnd(task: AppTask) {
  return task.requestedEndDate || task.requestedStartDate;
}

function getTimelineBounds(task: AppTask) {
  const anchors = [task.requestedStartDate, getCampaignEnd(task), task.briefDueDate, task.designExpectedDate].filter(isIsoDate);
  if (anchors.length === 0) return null;

  const sorted = [...anchors].sort((left, right) => left.localeCompare(right));
  return { startIso: sorted[0], endIso: sorted[sorted.length - 1] };
}

function getTimelineRange(tasks: AppTask[], viewMode: PlannerViewMode) {
  const scheduled = tasks.map(getTimelineBounds).filter(Boolean);
  const today = todayIso();

  if (scheduled.length === 0) {
    return {
      startIso: addDays(today, -3),
      endIso: addDays(today, 10),
    };
  }

  const minIso = scheduled.reduce((current, range) => (range!.startIso < current ? range!.startIso : current), scheduled[0]!.startIso);
  const maxIso = scheduled.reduce((current, range) => (range!.endIso > current ? range!.endIso : current), scheduled[0]!.endIso);
  const padding = viewMode === "day" ? 2 : viewMode === "week" ? 4 : 8;

  return {
    startIso: addDays(minIso, -padding),
    endIso: addDays(maxIso, padding),
  };
}

function buildDayColumns(startIso: string, endIso: string) {
  const totalDays = diffDays(startIso, endIso) + 1;
  return Array.from({ length: totalDays }, (_, index) => addDays(startIso, index));
}

function shouldRenderDayLabel(dateIso: string, index: number, viewMode: PlannerViewMode) {
  if (viewMode === "day") return true;
  if (viewMode === "week") return index % 2 === 0;
  return dateIso.endsWith("-01") || index % 7 === 0;
}

function getBarStyle(startIso: string, endIso: string, timelineStartIso: string, dayWidth: number) {
  const left = diffDays(timelineStartIso, startIso) * dayWidth;
  const width = Math.max((diffDays(startIso, endIso) + 1) * dayWidth - 8, 18);
  return { left, width };
}

function getMarkerStyle(markerIso: string, timelineStartIso: string, dayWidth: number) {
  const left = diffDays(timelineStartIso, markerIso) * dayWidth + dayWidth / 2;
  return { left };
}

function getDragPatch(task: AppTask, kind: DragKind, deltaDays: number): Partial<AppTask> | null {
  if (deltaDays === 0) return null;

  if (kind === "moveCampaign" || kind === "resizeCampaignStart" || kind === "resizeCampaignEnd") {
    if (!task.requestedStartDate) return null;

    const currentEnd = getCampaignEnd(task);

    if (kind === "moveCampaign") {
      return {
        requestedStartDate: addDays(task.requestedStartDate, deltaDays),
        requestedEndDate: addDays(currentEnd, deltaDays),
      };
    }

    if (kind === "resizeCampaignStart") {
      const nextStart = addDays(task.requestedStartDate, deltaDays);
      if (nextStart > currentEnd) return null;
      return {
        requestedStartDate: nextStart,
      };
    }

    const nextEnd = addDays(currentEnd, deltaDays);
    if (nextEnd < task.requestedStartDate) return null;
    return {
      requestedEndDate: nextEnd,
    };
  }

  if (kind === "moveBrief" && task.briefDueDate) {
    return { briefDueDate: addDays(task.briefDueDate, deltaDays) };
  }

  if (kind === "moveDesign" && task.designExpectedDate) {
    return { designExpectedDate: addDays(task.designExpectedDate, deltaDays) };
  }

  return null;
}

export function ManagerGanttChart({ tasks, users }: ManagerGanttChartProps) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [localTasks, setLocalTasks] = useState(tasks);
  const [viewMode, setViewMode] = useState<PlannerViewMode>("week");
  const [marketFilter, setMarketFilter] = useState<"all" | AppTask["market"]>("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [primaryFilter, setPrimaryFilter] = useState<ManagerPrimarySection | "other" | "all">("all");
  const [showCompleted, setShowCompleted] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [savingLabel, setSavingLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setLocalTasks(tasks);
  }, [tasks]);

  const userMap = useMemo(() => new Map(users.map((user) => [user.userId, user])), [users]);
  const ownerOptions = useMemo(
    () => users.filter((user) => user.role === "onsite" && user.isActive).sort((left, right) => left.name.localeCompare(right.name)),
    [users],
  );

  const filteredTasks = useMemo(
    () =>
      sortTasks(
        localTasks.filter((task) => {
          if (!showCompleted && !isActiveTask(task)) return false;
          if (marketFilter !== "all" && task.market !== marketFilter) return false;
          if (ownerFilter !== "all" && task.assignedOwner !== ownerFilter) return false;
          const primarySection = getManagerPrimarySection(task);
          if (primaryFilter === "other" && primarySection) return false;
          if (primaryFilter !== "all" && primaryFilter !== "other" && primarySection !== primaryFilter) return false;
          return true;
        }),
      ),
    [localTasks, marketFilter, ownerFilter, primaryFilter, showCompleted],
  );

  const scheduledTasks = useMemo(() => filteredTasks.filter((task) => getTimelineBounds(task)), [filteredTasks]);
  const unscheduledTasks = useMemo(() => filteredTasks.filter((task) => !getTimelineBounds(task)), [filteredTasks]);

  const timelineRange = useMemo(() => getTimelineRange(scheduledTasks, viewMode), [scheduledTasks, viewMode]);
  const dayColumns = useMemo(() => buildDayColumns(timelineRange.startIso, timelineRange.endIso), [timelineRange]);
  const dayWidth = dayWidthByViewMode[viewMode];
  const timelineWidth = dayColumns.length * dayWidth;
  const todayLineLeft = dayColumns.includes(todayIso()) ? diffDays(timelineRange.startIso, todayIso()) * dayWidth : -1;

  const monthSegments = useMemo(() => {
    const segments: Array<{ label: string; width: number }> = [];

    dayColumns.forEach((dateIso) => {
      const label = monthFormatter.format(parseIsoDate(dateIso));
      const last = segments.at(-1);
      if (!last || last.label !== label) {
        segments.push({ label, width: dayWidth });
      } else {
        last.width += dayWidth;
      }
    });

    return segments;
  }, [dayColumns, dayWidth]);

  const lanes = useMemo(() => {
    const grouped = new Map<
      string,
      {
        laneId: string;
        name: string;
        market: string;
        tasks: AppTask[];
      }
    >();

    scheduledTasks.forEach((task) => {
      const laneId = task.assignedOwner || "unassigned";
      const laneName = task.assignedOwner ? userMap.get(task.assignedOwner)?.name || "Unknown owner" : "Unassigned";
      const lane = grouped.get(laneId) || {
        laneId,
        name: laneName,
        market: task.assignedOwner ? userMap.get(task.assignedOwner)?.market || task.market : "Shared",
        tasks: [],
      };
      lane.tasks.push(task);
      grouped.set(laneId, lane);
    });

    return [...grouped.values()]
      .map((lane) => ({
        ...lane,
        tasks: sortTasks(lane.tasks),
      }))
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [scheduledTasks, userMap]);

  useEffect(() => {
    if (!dragState) return undefined;

    const handlePointerMove = (event: PointerEvent) => {
      const scroller = scrollRef.current;
      const dragPatch = getDragPatch(
        dragState.baseTask,
        dragState.kind,
        Math.round((event.clientX - dragState.startClientX + ((scroller?.scrollLeft ?? 0) - dragState.startScrollLeft)) / dayWidth),
      );

      if (!dragPatch) {
        setLocalTasks((current) => current.map((task) => (task.taskId === dragState.taskId ? dragState.baseTask : task)));
        return;
      }

      setLocalTasks((current) =>
        current.map((task) => (task.taskId === dragState.taskId ? { ...task, ...dragPatch, lastUpdatedBy: "Planner drag" } : task)),
      );
    };

    const handlePointerUp = async (event: PointerEvent) => {
      const scroller = scrollRef.current;
      const dragPatch = getDragPatch(
        dragState.baseTask,
        dragState.kind,
        Math.round((event.clientX - dragState.startClientX + ((scroller?.scrollLeft ?? 0) - dragState.startScrollLeft)) / dayWidth),
      );

      setDragState(null);

      if (!dragPatch) {
        setLocalTasks((current) => current.map((task) => (task.taskId === dragState.taskId ? dragState.baseTask : task)));
        return;
      }

      setSavingLabel(`Saving ${dragState.baseTask.campaignName}...`);
      setErrorMessage("");

      try {
        const response = await fetch(`/api/tasks/${dragState.taskId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...dragPatch,
            lastUpdatedBy: "Manager planner",
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to save timeline update.");
        }

        const updatedTask = (await response.json()) as AppTask;
        setLocalTasks((current) => current.map((task) => (task.taskId === updatedTask.taskId ? updatedTask : task)));
        router.refresh();
      } catch {
        setLocalTasks((current) => current.map((task) => (task.taskId === dragState.taskId ? dragState.baseTask : task)));
        setErrorMessage("Timeline drag could not be saved. Please try again.");
      } finally {
        setSavingLabel("");
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "grabbing";

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    };
  }, [dayWidth, dragState, router]);

  function startDrag(kind: DragKind, task: AppTask, event: React.PointerEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();

    setDragState({
      taskId: task.taskId,
      kind,
      startClientX: event.clientX,
      startScrollLeft: scrollRef.current?.scrollLeft ?? 0,
      baseTask: task,
    });
  }

  function openTask(taskId: string) {
    router.push(`/tasks/${taskId}`);
  }

  return (
    <details className="panel section-panel panel-collapsible manager-timeline-panel manager-timeline-breakout" id="task-gantt">
      <summary className="panel-collapsible-summary manager-timeline-summary">
        <span className="panel-title">
          <CalendarRange size={16} />
          Manager timeline planner
        </span>
        <span>{scheduledTasks.length} scheduled · {filteredTasks.length} visible · Expand planner</span>
      </summary>

      <div className="manager-timeline-body">
        <div className="gantt-toolbar manager-timeline-toolbar">
          <div className="gantt-toolbar-group">
            <span className="gantt-toolbar-label">
              <ListFilter size={14} />
              Filters
            </span>
            <label>
              View
              <select onChange={(event) => setViewMode(event.target.value as PlannerViewMode)} value={viewMode}>
                {viewModeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Market
              <select onChange={(event) => setMarketFilter(event.target.value as "all" | AppTask["market"])} value={marketFilter}>
                <option value="all">All markets</option>
                {markets.map((market) => (
                  <option key={market} value={market}>
                    {market}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Focus
              <select onChange={(event) => setPrimaryFilter(event.target.value as ManagerPrimarySection | "other" | "all")} value={primaryFilter}>
                {managerPrimarySectionOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Owner
              <select onChange={(event) => setOwnerFilter(event.target.value)} value={ownerFilter}>
                <option value="all">All owners</option>
                <option value="">Unassigned</option>
                {ownerOptions.map((user) => (
                  <option key={user.userId} value={user.userId}>
                    {user.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="gantt-toolbar-group">
            <span className="gantt-drag-hint">
              <GripHorizontal size={14} />
              Drag campaign bars or the brief/design markers directly on the planner.
            </span>
            <label className="gantt-toggle">
              <input checked={showCompleted} onChange={(event) => setShowCompleted(event.target.checked)} type="checkbox" />
              Show completed and cancelled
            </label>
          </div>
        </div>

        <div className="gantt-legend">
          <span className="gantt-legend-item gantt-legend-campaign">Campaign window</span>
          <span className="gantt-legend-item gantt-legend-brief">Brief due marker</span>
          <span className="gantt-legend-item gantt-legend-design">Design check marker</span>
          <span className="gantt-legend-note">Owners are grouped into swimlanes. Each campaign stays on one row for readability.</span>
        </div>

        {savingLabel ? (
          <div className="gantt-status">
            <LoaderCircle className="gantt-spinner" size={14} />
            <span>{savingLabel}</span>
          </div>
        ) : null}

        {errorMessage ? <p className="gantt-error">{errorMessage}</p> : null}

        {scheduledTasks.length === 0 ? (
          <p className="empty-state">
            No scheduled tasks match the current filters.
            {unscheduledTasks.length > 0 ? ` ${unscheduledTasks.length} tasks are currently unscheduled.` : ""}
          </p>
        ) : (
          <div className="manager-timeline-shell" ref={scrollRef}>
            <div className="manager-timeline-grid" style={{ ["--day-width" as string]: `${dayWidth}px`, ["--timeline-width" as string]: `${timelineWidth}px` }}>
              <div className="manager-timeline-header-row">
                <div className="manager-timeline-sidebar manager-timeline-sidebar-header">Campaign / owner</div>
                <div className="manager-timeline-header" style={{ width: timelineWidth }}>
                  <div className="manager-timeline-months">
                    {monthSegments.map((segment) => (
                      <div className="manager-timeline-month-cell" key={`${segment.label}-${segment.width}`} style={{ width: segment.width }}>
                        {segment.label}
                      </div>
                    ))}
                  </div>
                  <div className="manager-timeline-days">
                    {dayColumns.map((dateIso, index) => (
                      <div className="manager-timeline-day-cell" key={dateIso} style={{ width: dayWidth }}>
                        {shouldRenderDayLabel(dateIso, index, viewMode) ? shortDateFormatter.format(parseIsoDate(dateIso)) : ""}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {lanes.map((lane) => (
                <div className="manager-timeline-lane" key={lane.laneId}>
                  <div className="manager-timeline-lane-header">
                    <div className="manager-timeline-sidebar manager-timeline-lane-title">
                      <strong>{lane.name}</strong>
                      <span>
                        {lane.market} · {lane.tasks.length} campaign{lane.tasks.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="manager-timeline-lane-fill" style={{ width: timelineWidth }} />
                  </div>

                  {lane.tasks.map((task) => {
                    const primaryBucketLabel = getManagerPrimarySectionLabel(getManagerPrimarySection(task));
                    const campaignStart = task.requestedStartDate;
                    const campaignEnd = getCampaignEnd(task);
                    const bar = campaignStart ? getBarStyle(campaignStart, campaignEnd, timelineRange.startIso, dayWidth) : null;
                    const briefMarker = task.briefDueDate ? getMarkerStyle(task.briefDueDate, timelineRange.startIso, dayWidth) : null;
                    const designMarker = task.designExpectedDate
                      ? getMarkerStyle(task.designExpectedDate, timelineRange.startIso, dayWidth)
                      : null;

                    return (
                      <div className={`manager-timeline-task-row manager-timeline-task-row-${task.priority.toLowerCase()}`} key={task.taskId}>
                        <button className="manager-timeline-sidebar manager-timeline-task-meta" onClick={() => openTask(task.taskId)} type="button">
                          <strong>{task.campaignName}</strong>
                          <span>
                            {task.brand} · {task.market} · {primaryBucketLabel}
                          </span>
                          <small>
                            {campaignStart ? `${campaignStart}${task.requestedEndDate ? ` -> ${task.requestedEndDate}` : ""}` : "Start date missing"}
                          </small>
                        </button>

                        <div className="manager-timeline-track" style={{ width: timelineWidth }}>
                          <div className="manager-timeline-track-grid" />
                          {todayLineLeft >= 0 ? <div className="manager-timeline-today-line" style={{ left: todayLineLeft }} /> : null}

                          {bar ? (
                            <div className={`manager-timeline-bar manager-timeline-bar-${task.priority.toLowerCase()}`} style={bar}>
                              <button
                                aria-label={`Move ${task.campaignName}`}
                                className="manager-timeline-bar-body"
                                onPointerDown={(event) => startDrag("moveCampaign", task, event)}
                                type="button"
                              >
                                <span>{task.requestType}</span>
                              </button>
                              <button
                                aria-label={`Resize ${task.campaignName} start`}
                                className="manager-timeline-bar-handle manager-timeline-bar-handle-start"
                                onPointerDown={(event) => startDrag("resizeCampaignStart", task, event)}
                                type="button"
                              />
                              <button
                                aria-label={`Resize ${task.campaignName} end`}
                                className="manager-timeline-bar-handle manager-timeline-bar-handle-end"
                                onPointerDown={(event) => startDrag("resizeCampaignEnd", task, event)}
                                type="button"
                              />
                            </div>
                          ) : null}

                          {briefMarker ? (
                            <button
                              aria-label={`Move brief due for ${task.campaignName}`}
                              className="manager-timeline-marker manager-timeline-marker-brief"
                              onPointerDown={(event) => startDrag("moveBrief", task, event)}
                              style={briefMarker}
                              type="button"
                            >
                              B
                            </button>
                          ) : null}

                          {designMarker ? (
                            <button
                              aria-label={`Move design check for ${task.campaignName}`}
                              className="manager-timeline-marker manager-timeline-marker-design"
                              onPointerDown={(event) => startDrag("moveDesign", task, event)}
                              style={designMarker}
                              type="button"
                            >
                              D
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {unscheduledTasks.length > 0 ? (
          <div className="manager-timeline-unscheduled">
            <div className="panel-header">
              <h3 className="panel-title">Unscheduled tasks</h3>
              <span>{unscheduledTasks.length}</span>
            </div>
            <div className="manager-timeline-unscheduled-list">
              {unscheduledTasks.map((task) => (
                <button className="manager-timeline-unscheduled-card" key={task.taskId} onClick={() => openTask(task.taskId)} type="button">
                  <strong>{task.campaignName}</strong>
                  <span>
                    {task.brand} · {task.market} · {getManagerPrimarySectionLabel(getManagerPrimarySection(task))}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </details>
  );
}
