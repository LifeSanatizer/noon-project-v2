import { CalendarRange } from "lucide-react";
import { CalendarWorkspace } from "@/components/calendar-workspace";
import { PageHeader } from "@/components/page-header";
import { requireRoleAccess } from "@/lib/auth/server";
import { getAvailabilityEntries, getCalendarEvents } from "@/lib/calendar-store";
import { getUsers } from "@/lib/store";

export default async function CalendarPage() {
  const session = await requireRoleAccess(["manager", "onsite"]);
  const [events, availabilityEntries, users] = await Promise.all([getCalendarEvents(), getAvailabilityEntries(), getUsers()]);

  return (
    <div className="page-stack">
      <PageHeader
        title="Calendar workspace"
        description="View the campaign calendars, availability, and conflict impact in one place. Managers can edit; onsite remains view-only."
        backHref="/"
        meta={
          <div className="home-header-badges">
            <span className="home-badge">{events.length} planned events</span>
            <span className="home-badge home-badge-warm">{availabilityEntries.length} availability entries</span>
          </div>
        }
      />

      <section className="panel home-note-card">
        <div className="panel-header">
          <h2 className="panel-title">
            <CalendarRange size={16} />
            Shared calendar slot
          </h2>
          <span>{session.role === "manager" ? "Manager editing enabled" : "View only"}</span>
        </div>
        <p className="home-note-copy">
          This replaces the old design slot with one shared calendar workspace for Q2 HW, P1, Topical, availability, and impact checking.
        </p>
      </section>

      <CalendarWorkspace availabilityEntries={availabilityEntries} canEdit={session.role === "manager"} events={events} users={users} />
    </div>
  );
}
