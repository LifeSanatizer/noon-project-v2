"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Filter, GripHorizontal, Plus, Save, Search, Trash2 } from "lucide-react";
import { SearchableCombobox } from "@/components/searchable-combobox";
import type { AvailabilityEntry, CalendarEvent } from "@/lib/calendar-types";
import { availabilityApprovalStatuses, availabilityEntryTypes, calendarEventStatuses, calendarPlannerTypes } from "@/lib/calendar-types";
import {
  addDaysLocal,
  buildCalendarImpactItems,
  buildMonthDays,
  diffDays,
  getAvailabilityToneClass,
  getEventEndDate,
  getEventToneClass,
  getMonthOptions,
  isIsoDate,
  makeEmptyCalendarEvent,
} from "@/lib/calendar-utils";
import type { Market, User } from "@/lib/types";

type CalendarWorkspaceProps = {
  events: CalendarEvent[];
  availabilityEntries: AvailabilityEntry[];
  users: User[];
  canEdit: boolean;
};

type CalendarTab = "Q2_HW" | "P1" | "TOPICAL" | "availability" | "impact";
type CalendarView = "month" | "timeline";
type DragKind = "move" | "resizeStart" | "resizeEnd";
type DragState = {
  eventId: string;
  kind: DragKind;
  startClientX: number;
  baseEvent: CalendarEvent;
};

type EventDraft = Omit<CalendarEvent, "updatedAtIso">;
type AvailabilityDraft = Omit<AvailabilityEntry, "updatedAtIso">;

const tabOptions: Array<{ value: CalendarTab; label: string }> = [
  { value: "Q2_HW", label: "Q2 HW" },
  { value: "P1", label: "P1" },
  { value: "TOPICAL", label: "Topical" },
  { value: "availability", label: "Availability" },
  { value: "impact", label: "Impact" },
];

const monthFormatter = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" });
const shortDayFormatter = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric" });

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function buildSyntheticAvailability(users: User[]) {
  return users
    .filter((user) => user.availabilityStatus === "out")
    .map((user) => ({
      entryId: `USR-${user.userId}`,
      userId: user.userId,
      entryType: "out_of_office" as const,
      startDate: new Date().toISOString().slice(0, 10),
      endDate: user.outUntil || new Date().toISOString().slice(0, 10),
      note: user.availabilityNote || "Out of office",
      approvalStatus: "approved" as const,
      market: user.market,
      updatedAtIso: user.updatedAtIso,
    }));
}

function getTimelineBounds(events: CalendarEvent[]) {
  const dated = events.filter((event) => isIsoDate(event.startDate) && isIsoDate(getEventEndDate(event)));
  if (dated.length === 0) {
    const today = new Date().toISOString().slice(0, 10);
    return { startDate: addDaysLocal(today, -3), endDate: addDaysLocal(today, 10) };
  }

  const sortedStarts = dated.map((event) => event.startDate).sort();
  const sortedEnds = dated.map((event) => getEventEndDate(event)).sort();
  return {
    startDate: addDaysLocal(sortedStarts[0], -2),
    endDate: addDaysLocal(sortedEnds[sortedEnds.length - 1], 5),
  };
}

function getDragPatch(event: CalendarEvent, kind: DragKind, deltaDays: number): Partial<CalendarEvent> | null {
  if (deltaDays === 0) return null;
  const endDate = getEventEndDate(event);

  if (kind === "move") {
    return {
      startDate: addDaysLocal(event.startDate, deltaDays),
      endDate: addDaysLocal(endDate, deltaDays),
    };
  }

  if (kind === "resizeStart") {
    const nextStart = addDaysLocal(event.startDate, deltaDays);
    if (nextStart > endDate) return null;
    return { startDate: nextStart };
  }

  const nextEnd = addDaysLocal(endDate, deltaDays);
  if (nextEnd < event.startDate) return null;
  return { endDate: nextEnd };
}

export function CalendarWorkspace({ events, availabilityEntries, users, canEdit }: CalendarWorkspaceProps) {
  const [tab, setTab] = useState<CalendarTab>("Q2_HW");
  const [view, setView] = useState<CalendarView>("month");
  const [localEvents, setLocalEvents] = useState(events);
  const [localAvailabilityEntries, setLocalAvailabilityEntries] = useState(availabilityEntries);
  const [search, setSearch] = useState("");
  const [marketFilter, setMarketFilter] = useState<"all" | Market>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [ownerFilter, setOwnerFilter] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState(getMonthOptions(events, availabilityEntries)[0]);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [savingLabel, setSavingLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [editorDraft, setEditorDraft] = useState<EventDraft>(makeEmptyCalendarEvent());
  const [editorOpen, setEditorOpen] = useState(false);
  const [availabilityDraft, setAvailabilityDraft] = useState<AvailabilityDraft>({
    entryId: "",
    userId: "",
    entryType: "annual_leave",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    note: "",
    approvalStatus: "approved",
    market: "UAE",
  });
  const [availabilityEditorOpen, setAvailabilityEditorOpen] = useState(false);

  useEffect(() => {
    setLocalEvents(events);
  }, [events]);

  useEffect(() => {
    setLocalAvailabilityEntries(availabilityEntries);
  }, [availabilityEntries]);

  const mergedAvailability = useMemo(() => [...localAvailabilityEntries, ...buildSyntheticAvailability(users)], [localAvailabilityEntries, users]);
  const ownerOptions = useMemo(
    () => users.map((user) => ({ value: user.userId, label: user.name, keywords: `${user.market} ${user.role}` })).sort((a, b) => a.label.localeCompare(b.label)),
    [users],
  );
  const eventOptions = useMemo(
    () => localEvents.map((event) => ({ value: event.eventId, label: event.title, keywords: event.phaseLabel })).sort((a, b) => a.label.localeCompare(b.label)),
    [localEvents],
  );
  const query = search.trim().toLowerCase();

  const filteredEvents = useMemo(
    () =>
      localEvents.filter((event) => {
        if (tab !== "availability" && tab !== "impact" && event.plannerType !== tab) return false;
        if (marketFilter !== "all" && event.market !== marketFilter) return false;
        if (statusFilter !== "all" && event.status !== statusFilter) return false;
        if (ownerFilter !== "all" && event.pocUserId !== ownerFilter) return false;
        if (query) {
          const haystack = `${event.title} ${event.phaseLabel} ${event.slotLabel} ${event.note}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      }),
    [localEvents, marketFilter, ownerFilter, query, statusFilter, tab],
  );

  const monthOptions = useMemo(() => getMonthOptions(filteredEvents, mergedAvailability), [filteredEvents, mergedAvailability]);
  const activeMonth = monthOptions.includes(selectedMonth) ? selectedMonth : monthOptions[0];
  const monthDays = useMemo(() => buildMonthDays(activeMonth), [activeMonth]);
  const timelineBounds = useMemo(() => getTimelineBounds(filteredEvents), [filteredEvents]);
  const timelineDays = useMemo(() => {
    const total = diffDays(timelineBounds.startDate, timelineBounds.endDate) + 1;
    return Array.from({ length: total }, (_, index) => addDaysLocal(timelineBounds.startDate, index));
  }, [timelineBounds]);
  const dayWidth = 34;
  const impactItems = useMemo(() => buildCalendarImpactItems(filteredEvents, mergedAvailability, users), [filteredEvents, mergedAvailability, users]);

  useEffect(() => {
    if (!dragState || !canEdit) return undefined;

    const handlePointerMove = (event: PointerEvent) => {
      const deltaDays = Math.round((event.clientX - dragState.startClientX) / dayWidth);
      const patch = getDragPatch(dragState.baseEvent, dragState.kind, deltaDays);
      if (!patch) return;
      setLocalEvents((current) => current.map((item) => (item.eventId === dragState.eventId ? { ...item, ...patch } : item)));
    };

    const handlePointerUp = async (event: PointerEvent) => {
      const deltaDays = Math.round((event.clientX - dragState.startClientX) / dayWidth);
      const patch = getDragPatch(dragState.baseEvent, dragState.kind, deltaDays);
      setDragState(null);
      if (!patch) {
        setLocalEvents((current) => current.map((item) => (item.eventId === dragState.eventId ? dragState.baseEvent : item)));
        return;
      }

      setSavingLabel(`Saving ${dragState.baseEvent.title}...`);
      setErrorMessage("");
      try {
        const response = await fetch(`/api/calendar/events/${dragState.eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        if (!response.ok) {
          const body = (await response.json()) as { error?: string };
          throw new Error(body.error || "Could not save event changes.");
        }
        const saved = (await response.json()) as CalendarEvent;
        setLocalEvents((current) => current.map((item) => (item.eventId === saved.eventId ? saved : item)));
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : "Could not save event changes.");
        setLocalEvents((current) => current.map((item) => (item.eventId === dragState.eventId ? dragState.baseEvent : item)));
      } finally {
        setSavingLabel("");
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp, { once: true });

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [canEdit, dragState]);

  function openCreateForm() {
    const next = makeEmptyCalendarEvent();
    next.plannerType = tab === "availability" || tab === "impact" ? "Q2_HW" : tab;
    setEditorDraft(next);
    setEditorOpen(true);
  }

  function openEditForm(event: CalendarEvent) {
    const { updatedAtIso, ...draft } = event;
    void updatedAtIso;
    setEditorDraft(draft);
    setEditorOpen(true);
  }

  async function handleSaveEvent() {
    setSavingLabel(editorDraft.eventId ? `Saving ${editorDraft.title}...` : `Creating ${editorDraft.title || "event"}...`);
    setErrorMessage("");
    try {
      const response = await fetch(editorDraft.eventId ? `/api/calendar/events/${editorDraft.eventId}` : "/api/calendar/events", {
        method: editorDraft.eventId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editorDraft,
          eventId: undefined,
        }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || "Could not save event.");
      }
      const saved = (await response.json()) as CalendarEvent;
      setLocalEvents((current) => {
        const existingIndex = current.findIndex((item) => item.eventId === saved.eventId);
        if (existingIndex === -1) return [saved, ...current];
        return current.map((item) => (item.eventId === saved.eventId ? saved : item));
      });
      setEditorOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save event.");
    } finally {
      setSavingLabel("");
    }
  }


  async function handleSaveAvailability() {
    setSavingLabel(availabilityDraft.entryId ? `Saving availability...` : `Creating availability...`);
    setErrorMessage("");
    try {
      const response = await fetch(availabilityDraft.entryId ? `/api/calendar/availability/${availabilityDraft.entryId}` : "/api/calendar/availability", {
        method: availabilityDraft.entryId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(availabilityDraft),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || "Could not save availability entry.");
      }
      const saved = (await response.json()) as AvailabilityEntry;
      setLocalAvailabilityEntries((current) => {
        const exists = current.some((item) => item.entryId === saved.entryId);
        return exists ? current.map((item) => (item.entryId === saved.entryId ? saved : item)) : [saved, ...current];
      });
      setAvailabilityEditorOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not save availability entry.");
    } finally {
      setSavingLabel("");
    }
  }

  async function handleDeleteAvailability() {
    if (!availabilityDraft.entryId) return;
    if (!window.confirm("Delete this availability entry?")) return;
    setSavingLabel("Deleting availability...");
    setErrorMessage("");
    try {
      const response = await fetch(`/api/calendar/availability/${availabilityDraft.entryId}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || "Could not delete availability entry.");
      }
      setLocalAvailabilityEntries((current) => current.filter((item) => item.entryId !== availabilityDraft.entryId));
      setAvailabilityEditorOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not delete availability entry.");
    } finally {
      setSavingLabel("");
    }
  }

  async function handleDeleteEvent() {
    if (!editorDraft.eventId) return;
    if (!window.confirm(`Delete ${editorDraft.title}?`)) return;
    setSavingLabel(`Deleting ${editorDraft.title}...`);
    setErrorMessage("");
    try {
      const response = await fetch(`/api/calendar/events/${editorDraft.eventId}`, { method: "DELETE" });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error || "Could not delete event.");
      }
      setLocalEvents((current) => current.filter((item) => item.eventId !== editorDraft.eventId && item.parentEventId !== editorDraft.eventId));
      setEditorOpen(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Could not delete event.");
    } finally {
      setSavingLabel("");
    }
  }

  return (
    <div className="page-stack">
      <section className="panel calendar-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <CalendarRange size={16} />
            Calendar workspace
          </h2>
          <span>{canEdit ? "Managers can edit this workspace" : "View only"}</span>
        </div>

        <div className="calendar-toolbar-grid">
          <div className="calendar-tab-row">
            {tabOptions.map((option) => (
              <button
                className={`activity-log-button ${tab === option.value ? "primary-button" : "secondary-button"}`}
                key={option.value}
                onClick={() => setTab(option.value)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="calendar-filter-row">
            <label className="calendar-search-input">
              <span>Search</span>
              <div className="calendar-search-wrap">
                <Search size={14} />
                <input onChange={(event) => setSearch(event.target.value)} placeholder="Search campaigns, phases, notes..." value={search} />
              </div>
            </label>

            <label>
              <span>Month</span>
              <select onChange={(event) => setSelectedMonth(event.target.value)} value={activeMonth}>
                {monthOptions.map((month) => (
                  <option key={month} value={month}>
                    {monthFormatter.format(parseDate(`${month}-01`))}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Market</span>
              <select onChange={(event) => setMarketFilter(event.target.value as "all" | Market)} value={marketFilter}>
                <option value="all">All markets</option>
                <option value="UAE">UAE</option>
                <option value="KSA">KSA</option>
              </select>
            </label>

            {tab !== "availability" && tab !== "impact" ? (
              <label>
                <span>Status</span>
                <select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                  <option value="all">All statuses</option>
                  {calendarEventStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label>
              <span>Owner / POC</span>
              <SearchableCombobox
                emptyLabel="No matching users"
                onChange={setOwnerFilter}
                options={[{ value: "all", label: "All owners" }, ...ownerOptions]}
                placeholder="Type a name"
                value={ownerFilter}
              />
            </label>
          </div>

          {tab !== "availability" && tab !== "impact" ? (
            <div className="calendar-view-switcher">
              <button className={view === "month" ? "primary-button activity-log-button" : "secondary-button activity-log-button"} onClick={() => setView("month")} type="button">
                <CalendarDays size={14} />
                Month view
              </button>
              <button className={view === "timeline" ? "primary-button activity-log-button" : "secondary-button activity-log-button"} onClick={() => setView("timeline")} type="button">
                <GripHorizontal size={14} />
                Timeline view
              </button>
              {canEdit ? (
                <button className="secondary-button activity-log-button" onClick={openCreateForm} type="button">
                  <Plus size={14} />
                  New event
                </button>
              ) : null}
            </div>
          ) : null}

          {tab === "availability" && canEdit ? (
            <div className="calendar-view-switcher">
              <button className="secondary-button activity-log-button" onClick={() => { setAvailabilityDraft({ entryId: "", userId: ownerOptions[0]?.value || "", entryType: "annual_leave", startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10), note: "", approvalStatus: "approved", market: marketFilter === "all" ? "UAE" : marketFilter }); setAvailabilityEditorOpen(true); }} type="button">
                <Plus size={14} />
                New availability
              </button>
            </div>
          ) : null}
        </div>

        {savingLabel ? <p className="calendar-helper-text">{savingLabel}</p> : null}
        {errorMessage ? <p className="auth-error">{errorMessage}</p> : null}
      </section>

      {tab === "availability" ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Filter size={16} />
              Availability month view
            </h2>
            <span>{monthFormatter.format(parseDate(`${activeMonth}-01`))}</span>
          </div>
          <div className="calendar-month-grid calendar-availability-grid">
            <div className="calendar-month-grid-head sticky">Team member</div>
            {monthDays.map((day) => (
              <div className="calendar-month-grid-head" key={day}>
                {shortDayFormatter.format(parseDate(day))}
              </div>
            ))}
            {users
              .filter((user) => ownerFilter === "all" || user.userId === ownerFilter)
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((user) => (
                <>
                  <div className="calendar-month-grid-label" key={`${user.userId}-label`}>
                    <strong>{user.name}</strong>
                    <span>{user.market}</span>
                  </div>
                  {monthDays.map((day) => {
                    const entry = mergedAvailability.find(
                      (item) => item.userId === user.userId && item.startDate <= day && item.endDate >= day,
                    );
                    return (
                      <div className={`calendar-month-cell ${entry ? getAvailabilityToneClass(entry) : ""}`} key={`${user.userId}-${day}`}>
                        {entry ? entry.entryType.replace(/_/g, " ") : ""}
                      </div>
                    );
                  })}
                </>
              ))}
          </div>

          {canEdit ? (
            <div className="calendar-availability-admin">
              <div className="panel-header">
                <h3 className="panel-title">Manage availability</h3>
                <span>{localAvailabilityEntries.length} stored entries</span>
              </div>
              <div className="calendar-impact-list">
                {localAvailabilityEntries
                  .filter((entry) => ownerFilter === "all" || entry.userId === ownerFilter)
                  .map((entry) => {
                    const owner = users.find((user) => user.userId === entry.userId);
                    return (
                      <article className="calendar-impact-card" key={entry.entryId}>
                        <strong>{owner?.name || entry.userId}</strong>
                        <span>{entry.startDate} to {entry.endDate} - {entry.entryType.replace(/_/g, " ")} - {entry.approvalStatus}</span>
                        <p>{entry.note || "No note"}</p>
                        <button
                          className="secondary-button activity-log-button"
                          onClick={() => {
                            setAvailabilityDraft({
                              entryId: entry.entryId,
                              userId: entry.userId,
                              entryType: entry.entryType,
                              startDate: entry.startDate,
                              endDate: entry.endDate,
                              note: entry.note,
                              approvalStatus: entry.approvalStatus,
                              market: entry.market,
                            });
                            setAvailabilityEditorOpen(true);
                          }}
                          type="button"
                        >
                          Edit entry
                        </button>
                      </article>
                    );
                  })}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {tab === "impact" ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Filter size={16} />
              Coverage impact
            </h2>
            <span>{impactItems.length} conflicts</span>
          </div>
          <div className="calendar-impact-list">
            {impactItems.length === 0 ? <p className="empty-state">No conflicts found for the current filters.</p> : null}
            {impactItems.map((item) => (
              <article className="calendar-impact-card" key={item.event.eventId}>
                <strong>{item.event.title}</strong>
                <span>
                  {item.event.startDate} to {item.event.endDate} · {item.event.plannerType} · {item.owner?.name || "Unassigned"}
                </span>
                <p>{item.conflictingEntries.map((entry) => entry.entryType.replace(/_/g, " ")).join(", ") || "Owner marked out today"}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {tab !== "availability" && tab !== "impact" && view === "month" ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <CalendarDays size={16} />
              {tabOptions.find((option) => option.value === tab)?.label} month grid
            </h2>
            <span>{filteredEvents.length} events</span>
          </div>

          <div className="calendar-month-grid">
            <div className="calendar-month-grid-head sticky">Event</div>
            {monthDays.map((day) => (
              <div className="calendar-month-grid-head" key={day}>
                {shortDayFormatter.format(parseDate(day))}
              </div>
            ))}
            {filteredEvents.map((event) => {
              const ownerName = users.find((user) => user.userId === event.pocUserId)?.name || "No owner";
              return (
                <>
                  <button className="calendar-month-grid-label calendar-month-grid-label-button" key={`${event.eventId}-label`} onClick={() => (canEdit ? openEditForm(event) : undefined)} type="button">
                    <strong>{event.title}</strong>
                    <span>
                      {event.phaseLabel || event.slotLabel || ownerName} · {event.market}
                    </span>
                  </button>
                  {monthDays.map((day) => {
                    const active = event.startDate <= day && getEventEndDate(event) >= day;
                    const isStart = event.startDate === day;
                    const isEnd = getEventEndDate(event) === day;
                    return (
                      <div className={`calendar-month-cell ${active ? `calendar-month-cell-active ${getEventToneClass(event)}` : ""} ${isStart ? "calendar-month-cell-start" : ""} ${isEnd ? "calendar-month-cell-end" : ""}`} key={`${event.eventId}-${day}`}>
                        {active && isStart ? event.phaseLabel || event.slotLabel || event.title : ""}
                      </div>
                    );
                  })}
                </>
              );
            })}
          </div>
        </section>
      ) : null}

      {tab !== "availability" && tab !== "impact" && view === "timeline" ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <CalendarRange size={16} />
              Timeline view
            </h2>
            <span>{filteredEvents.length} events</span>
          </div>
          <div className="calendar-timeline-shell">
            <div className="calendar-timeline-header" style={{ width: `${timelineDays.length * dayWidth}px` }}>
              {timelineDays.map((day) => (
                <div className="calendar-timeline-day" key={day} style={{ width: `${dayWidth}px` }}>
                  {shortDayFormatter.format(parseDate(day))}
                </div>
              ))}
            </div>
            <div className="calendar-timeline-list">
              {filteredEvents.map((event) => {
                const left = diffDays(timelineBounds.startDate, event.startDate) * dayWidth;
                const width = Math.max((diffDays(event.startDate, getEventEndDate(event)) + 1) * dayWidth - 4, 16);
                const ownerName = users.find((user) => user.userId === event.pocUserId)?.name || "No owner";
                return (
                  <div className="calendar-timeline-row" key={event.eventId}>
                    <button className="calendar-timeline-meta" onClick={() => (canEdit ? openEditForm(event) : undefined)} type="button">
                      <strong>{event.title}</strong>
                      <span>{event.phaseLabel || event.slotLabel || ownerName}</span>
                    </button>
                    <div className="calendar-timeline-track" style={{ width: `${timelineDays.length * dayWidth}px` }}>
                      <div className={`calendar-timeline-bar ${getEventToneClass(event)}`} style={{ left: `${left}px`, width: `${width}px` }}>
                        {canEdit ? (
                          <button className="calendar-timeline-handle calendar-timeline-handle-start" onPointerDown={(pointerEvent) => setDragState({ eventId: event.eventId, kind: "resizeStart", startClientX: pointerEvent.clientX, baseEvent: event })} type="button" />
                        ) : null}
                        <button className="calendar-timeline-bar-body" onPointerDown={(pointerEvent) => (canEdit ? setDragState({ eventId: event.eventId, kind: "move", startClientX: pointerEvent.clientX, baseEvent: event }) : undefined)} type="button">
                          {event.phaseLabel || event.slotLabel || event.title}
                        </button>
                        {canEdit ? (
                          <button className="calendar-timeline-handle calendar-timeline-handle-end" onPointerDown={(pointerEvent) => setDragState({ eventId: event.eventId, kind: "resizeEnd", startClientX: pointerEvent.clientX, baseEvent: event })} type="button" />
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}


      {canEdit && availabilityEditorOpen ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Save size={16} />
              {availabilityDraft.entryId ? "Edit availability entry" : "Create availability entry"}
            </h2>
            <span>Manager only</span>
          </div>
          <div className="field-grid compact-field-grid">
            <label>
              User
              <SearchableCombobox onChange={(value) => setAvailabilityDraft((current) => ({ ...current, userId: value }))} options={ownerOptions} value={availabilityDraft.userId} />
            </label>
            <label>
              Entry type
              <select onChange={(event) => setAvailabilityDraft((current) => ({ ...current, entryType: event.target.value as AvailabilityDraft["entryType"] }))} value={availabilityDraft.entryType}>
                {availabilityEntryTypes.map((entryType) => (
                  <option key={entryType} value={entryType}>
                    {entryType.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Start date
              <input onChange={(event) => setAvailabilityDraft((current) => ({ ...current, startDate: event.target.value }))} type="date" value={availabilityDraft.startDate} />
            </label>
            <label>
              End date
              <input onChange={(event) => setAvailabilityDraft((current) => ({ ...current, endDate: event.target.value }))} type="date" value={availabilityDraft.endDate} />
            </label>
            <label>
              Approval
              <select onChange={(event) => setAvailabilityDraft((current) => ({ ...current, approvalStatus: event.target.value as AvailabilityDraft["approvalStatus"] }))} value={availabilityDraft.approvalStatus}>
                {availabilityApprovalStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Market
              <select onChange={(event) => setAvailabilityDraft((current) => ({ ...current, market: event.target.value }))} value={availabilityDraft.market}>
                <option value="UAE">UAE</option>
                <option value="KSA">KSA</option>
              </select>
            </label>
            <label className="full-width">
              Note
              <textarea onChange={(event) => setAvailabilityDraft((current) => ({ ...current, note: event.target.value }))} rows={3} value={availabilityDraft.note} />
            </label>
          </div>
          <div className="user-admin-actions">
            <button className="primary-button activity-log-button" onClick={handleSaveAvailability} type="button">
              <Save size={14} />
              Save availability
            </button>
            {availabilityDraft.entryId ? (
              <button className="danger-button activity-log-button" onClick={handleDeleteAvailability} type="button">
                <Trash2 size={14} />
                Delete entry
              </button>
            ) : null}
            <button className="secondary-button activity-log-button" onClick={() => setAvailabilityEditorOpen(false)} type="button">
              Close editor
            </button>
          </div>
        </section>
      ) : null}

      {canEdit && editorOpen ? (
        <section className="panel calendar-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Save size={16} />
              {editorDraft.eventId ? "Edit calendar event" : "Create calendar event"}
            </h2>
            <span>Manager only</span>
          </div>
          <div className="field-grid compact-field-grid">
            <label>
              Title
              <input onChange={(event) => setEditorDraft((current) => ({ ...current, title: event.target.value }))} value={editorDraft.title} />
            </label>
            <label>
              Planner
              <SearchableCombobox
                onChange={(value) => setEditorDraft((current) => ({ ...current, plannerType: value as EventDraft["plannerType"] }))}
                options={calendarPlannerTypes.map((value) => ({ value, label: value.replace("_", " ") }))}
                value={editorDraft.plannerType}
              />
            </label>
            <label>
              Market
              <select onChange={(event) => setEditorDraft((current) => ({ ...current, market: event.target.value as Market }))} value={editorDraft.market}>
                <option value="UAE">UAE</option>
                <option value="KSA">KSA</option>
              </select>
            </label>
            <label>
              Status
              <select onChange={(event) => setEditorDraft((current) => ({ ...current, status: event.target.value as EventDraft["status"] }))} value={editorDraft.status}>
                {calendarEventStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              POC
              <SearchableCombobox onChange={(value) => setEditorDraft((current) => ({ ...current, pocUserId: value }))} options={[{ value: "", label: "Unassigned" }, ...ownerOptions]} value={editorDraft.pocUserId} />
            </label>
            <label>
              Parent campaign
              <SearchableCombobox onChange={(value) => setEditorDraft((current) => ({ ...current, parentEventId: value }))} options={[{ value: "", label: "No parent" }, ...eventOptions.filter((option) => option.value !== editorDraft.eventId)]} value={editorDraft.parentEventId} />
            </label>
            <label>
              Phase label
              <input onChange={(event) => setEditorDraft((current) => ({ ...current, phaseLabel: event.target.value }))} value={editorDraft.phaseLabel} />
            </label>
            <label>
              Slot label
              <input onChange={(event) => setEditorDraft((current) => ({ ...current, slotLabel: event.target.value }))} value={editorDraft.slotLabel} />
            </label>
            <label>
              Start date
              <input onChange={(event) => setEditorDraft((current) => ({ ...current, startDate: event.target.value }))} type="date" value={editorDraft.startDate} />
            </label>
            <label>
              End date
              <input onChange={(event) => setEditorDraft((current) => ({ ...current, endDate: event.target.value }))} type="date" value={editorDraft.endDate} />
            </label>
            <label>
              Start time
              <input disabled={editorDraft.isAllDay} onChange={(event) => setEditorDraft((current) => ({ ...current, startTime: event.target.value }))} type="time" value={editorDraft.startTime} />
            </label>
            <label>
              End time
              <input disabled={editorDraft.isAllDay} onChange={(event) => setEditorDraft((current) => ({ ...current, endTime: event.target.value }))} type="time" value={editorDraft.endTime} />
            </label>
            <label className="calendar-inline-toggle">
              <span>All day</span>
              <input checked={editorDraft.isAllDay} onChange={(event) => setEditorDraft((current) => ({ ...current, isAllDay: event.target.checked }))} type="checkbox" />
            </label>
            <label className="full-width">
              Notes
              <textarea onChange={(event) => setEditorDraft((current) => ({ ...current, note: event.target.value }))} rows={3} value={editorDraft.note} />
            </label>
          </div>
          <div className="user-admin-actions">
            <button className="primary-button activity-log-button" onClick={handleSaveEvent} type="button">
              <Save size={14} />
              Save event
            </button>
            {editorDraft.eventId ? (
              <button className="danger-button activity-log-button" onClick={handleDeleteEvent} type="button">
                <Trash2 size={14} />
                Delete event
              </button>
            ) : null}
            <button className="secondary-button activity-log-button" onClick={() => setEditorOpen(false)} type="button">
              Close editor
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
