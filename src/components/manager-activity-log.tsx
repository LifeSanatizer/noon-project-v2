"use client";

import { useMemo, useState } from "react";
import { Download, History, RotateCcw } from "lucide-react";
import { addDays, todayIso } from "@/lib/date";
import type { ActivityAction, ActivityEntityType, ActivityLogEntry } from "@/lib/types";

type ManagerActivityLogProps = {
  entries: ActivityLogEntry[];
};

const actionLabels: Record<ActivityAction, string> = {
  task_created: "Task created",
  task_updated: "Task updated",
  task_deleted: "Task deleted",
  task_reassigned: "Task reassigned",
  task_snoozed: "Task snoozed",
  task_schedule_updated: "Timeline updated",
  user_created: "User created",
  user_updated: "User updated",
  user_deleted: "User deleted",
  user_availability_updated: "Availability updated",
};

const activityStampFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Dubai",
});

function normalizeLegacyDateString(raw: string) {
  return raw.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

function looksLikeDateField(field: string) {
  return /date|time|until|updated/i.test(field);
}

function formatActivityValue(field: string, value: string) {
  const raw = value.trim();
  if (!raw) return "(empty)";
  if (raw.includes("1899") || raw.includes("1900")) return "(empty)";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  if (looksLikeDateField(field) && /^\d+(\.\d+)?$/.test(raw)) return "(empty)";

  const normalizedRaw = normalizeLegacyDateString(raw);
  const parsed = new Date(normalizedRaw);
  if (Number.isNaN(parsed.getTime())) {
    if (looksLikeDateField(field) || /^(\w{3}\s\w{3}\s\d{2}\s\d{4})/.test(raw)) return "(empty)";
    return raw;
  }
  if (parsed.getUTCFullYear() < 2001) return "(empty)";

  return activityStampFormatter.format(parsed);
}

function formatLoggedAt(loggedAtIso: string) {
  const parsed = new Date(loggedAtIso);
  if (Number.isNaN(parsed.getTime())) return loggedAtIso;
  return `${activityStampFormatter.format(parsed)} GST`;
}

function csvEscape(value: string) {
  if (!/[",\n]/.test(value)) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

function buildCsv(entries: ActivityLogEntry[]) {
  const headers = [
    "Date",
    "Time",
    "Timestamp ISO",
    "Actor",
    "Source",
    "Entity Type",
    "Entity ID",
    "Entity Label",
    "Action",
    "Summary",
    "Changed Fields",
  ];

  const rows = entries.map((entry) => [
    entry.businessDate,
    entry.businessTime,
    entry.loggedAtIso,
    entry.actor,
    entry.source,
    entry.entityType,
    entry.entityId,
    entry.entityLabel,
    actionLabels[entry.action],
    entry.summary,
    entry.changedFields.map((change) => `${change.field}: ${formatActivityValue(change.field, change.before)} -> ${formatActivityValue(change.field, change.after)}`).join(" | "),
  ]);

  return [headers, ...rows].map((row) => row.map((cell) => csvEscape(cell)).join(",")).join("\n");
}

export function ManagerActivityLog({ entries }: ManagerActivityLogProps) {
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState<"all" | ActivityEntityType>("all");
  const [action, setAction] = useState<"all" | ActivityAction>("all");
  const [actor, setActor] = useState("all");
  const [dateMode, setDateMode] = useState<"all" | "today" | "last7" | "custom">("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const actorOptions = useMemo(
    () => [...new Set(entries.map((entry) => entry.actor).filter(Boolean))].sort((left, right) => left.localeCompare(right)),
    [entries],
  );

  const filteredEntries = useMemo(() => {
    const today = todayIso();
    const sevenDaysAgo = addDays(today, -6);
    const query = search.trim().toLowerCase();

    return entries.filter((entry) => {
      if (entityType !== "all" && entry.entityType !== entityType) return false;
      if (action !== "all" && entry.action !== action) return false;
      if (actor !== "all" && entry.actor !== actor) return false;

      if (dateMode === "today" && entry.businessDate !== today) return false;
      if (dateMode === "last7" && (entry.businessDate < sevenDaysAgo || entry.businessDate > today)) return false;
      if (dateMode === "custom" && startDate && entry.businessDate < startDate) return false;
      if (dateMode === "custom" && endDate && entry.businessDate > endDate) return false;

      if (!query) return true;

      const haystack = [
        entry.summary,
        entry.actor,
        entry.source,
        entry.entityId,
        entry.entityLabel,
        actionLabels[entry.action],
        ...entry.changedFields.flatMap((change) => [change.field, change.before, change.after]),
      ]
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [action, actor, dateMode, endDate, entries, entityType, search, startDate]);

  function clearFilters() {
    setSearch("");
    setEntityType("all");
    setAction("all");
    setActor("all");
    setDateMode("all");
    setStartDate("");
    setEndDate("");
  }

  function exportCsv() {
    const csv = buildCsv(filteredEntries);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `manager-activity-log-${todayIso()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <details className="panel section-panel panel-collapsible activity-log-panel" open>
      <summary className="panel-collapsible-summary">
        <span className="panel-title">
          <History size={16} />
          Manager activity log
        </span>
        <span>{filteredEntries.length} visible entries</span>
      </summary>

      <div className="activity-log-toolbar">
        <label className="activity-log-search">
          Search
          <input onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks, actors, and fields" value={search} />
        </label>
        <label>
          Entity
          <select onChange={(event) => setEntityType(event.target.value as "all" | ActivityEntityType)} value={entityType}>
            <option value="all">All entities</option>
            <option value="task">Tasks</option>
            <option value="user">Users</option>
          </select>
        </label>
        <label>
          Action
          <select onChange={(event) => setAction(event.target.value as "all" | ActivityAction)} value={action}>
            <option value="all">All actions</option>
            {Object.entries(actionLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Actor
          <select onChange={(event) => setActor(event.target.value)} value={actor}>
            <option value="all">All actors</option>
            {actorOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date window
          <select
            onChange={(event) => setDateMode(event.target.value as "all" | "today" | "last7" | "custom")}
            value={dateMode}
          >
            <option value="all">All dates</option>
            <option value="today">Today</option>
            <option value="last7">Last 7 days</option>
            <option value="custom">Custom range</option>
          </select>
        </label>
        {dateMode === "custom" ? (
          <>
            <label>
              From
              <input onChange={(event) => setStartDate(event.target.value)} type="date" value={startDate} />
            </label>
            <label>
              To
              <input onChange={(event) => setEndDate(event.target.value)} type="date" value={endDate} />
            </label>
          </>
        ) : null}
        <div className="activity-log-actions">
          <button className="secondary-button activity-log-button" onClick={clearFilters} type="button">
            <RotateCcw size={14} />
            Clear filters
          </button>
          <button className="primary-button activity-log-button" onClick={exportCsv} type="button">
            <Download size={14} />
            Download CSV
          </button>
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <p className="empty-state">No activity matches the current filters.</p>
      ) : (
        <div className="activity-log-list">
          {filteredEntries.map((entry) => (
            <article className="activity-log-card" key={entry.activityId}>
              <div className="activity-log-card-head">
                <div>
                  <strong>{entry.summary}</strong>
                  <p className="table-meta">
                    {entry.entityLabel || entry.entityId} · {entry.entityType} · {actionLabels[entry.action]}
                  </p>
                </div>
                <div className="activity-log-stamps">
                  <span>{entry.businessDate}</span>
                  <span>{entry.businessTime}</span>
                </div>
              </div>

              <div className="activity-log-meta">
                <span>Actor: {entry.actor}</span>
                <span>Source: {entry.source}</span>
                <span>ID: {entry.entityId}</span>
                <span>Logged: {formatLoggedAt(entry.loggedAtIso)}</span>
              </div>

              {entry.changedFields.length > 0 ? (
                <details className="activity-log-changes">
                  <summary>Changed fields ({entry.changedFields.length})</summary>
                  <div className="activity-log-change-list">
                    {entry.changedFields.map((change) => (
                      <div className="activity-log-change" key={`${entry.activityId}-${change.field}`}>
                        <strong>{change.field}</strong>
                        <span>{formatActivityValue(change.field, change.before)}</span>
                        <span>{formatActivityValue(change.field, change.after)}</span>
                      </div>
                    ))}
                  </div>
                </details>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </details>
  );
}
