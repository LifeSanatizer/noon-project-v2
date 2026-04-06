import Link from "next/link";
import { AlertOctagon, BriefcaseBusiness, CalendarClock, CalendarRange, LayoutDashboard, Rocket, ShieldCheck, UsersRound } from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/server";
import { getTasks, getUsers } from "@/lib/store";
import { buildManagerDashboard, isUserOutToday } from "@/lib/task-utils";

export default async function HomePage() {
  const [users, tasks, session] = await Promise.all([getUsers(), getTasks(), getSession()]);
  const dashboard = buildManagerDashboard(tasks, users);
  const onsiteUsers = users.filter((user) => user.role === "onsite" && user.isActive);
  const availableOnsiteUsers = onsiteUsers.filter((user) => !isUserOutToday(user));
  const roleLabel = session?.role === "manager" ? "Manager" : session?.role === "onsite" ? "Onsite" : "Workspace";

  const roleConfig =
    session?.role === "onsite"
      ? {
          title: "Onsite workspace",
          description: "Jump into today's launch board, pick your name, and get to the tasks that actually need action right now.",
          spotlightTitle: "Your launch desk is ready.",
          spotlightCopy: "Open the onsite board to see what needs to go live, what still needs briefing, and what is lining up next.",
          primaryHref: "/onsite",
          highlightLabels: [
            { label: "Go live today", value: dashboard.counts.goLiveToday, icon: Rocket },
            { label: "Briefs due", value: dashboard.counts.briefsDueToday, icon: CalendarClock },
            { label: "Onsite in", value: availableOnsiteUsers.length, icon: ShieldCheck },
            { label: "Tomorrow", value: dashboard.counts.goLiveTomorrow, icon: AlertOctagon },
          ],
        }
        : {
            title: "Manager workspace",
            description: "Use this as your launch desk: jump straight into planning, coverage decisions, timeline edits, and execution follow-up.",
            spotlightTitle: "Everything important is one click away.",
            spotlightCopy: "Manager covers planning and risk, onsite covers launches and briefs, and Calendar keeps campaigns, availability, and long-range planning visible in one place.",
            primaryHref: "/manager",
            highlightLabels: [
              { label: "Go live today", value: dashboard.counts.goLiveToday, icon: Rocket },
              { label: "Briefs due", value: dashboard.counts.briefsDueToday, icon: CalendarClock },
              { label: "Coverage needed", value: dashboard.counts.impactedCoverage, icon: AlertOctagon },
              { label: "Onsite available", value: availableOnsiteUsers.length, icon: ShieldCheck },
            ],
          };

  return (
    <div className="page-stack">
      <PageHeader
        title={roleConfig.title}
        description={roleConfig.description}
        meta={
          <div className="home-header-badges">
            <span className="home-badge">Signed in as {roleLabel}</span>
            <span className="home-badge home-badge-warm">{dashboard.counts.goLiveToday} launches active today</span>
          </div>
        }
      />

      <section className="panel home-spotlight">
        <div className="home-spotlight-copy">
          <p className="eyebrow">Today at a glance</p>
          <h2>{roleConfig.spotlightTitle}</h2>
          <p className="page-description">{roleConfig.spotlightCopy}</p>
        </div>
        <div className="home-highlight-grid">
          {roleConfig.highlightLabels.map(({ label, value, icon: Icon }) => (
            <article className="home-highlight-card" key={label}>
              <span className="card-kicker">
                <Icon size={16} />
                {label}
              </span>
              <strong>{value}</strong>
            </article>
          ))}
        </div>
      </section>

      <section className="hero-grid">
        <Link className={`hero-card ${roleConfig.primaryHref === "/manager" ? "hero-card-priority" : ""}`} href="/manager">
          <span className="card-kicker">
            <LayoutDashboard size={16} />
            Manager dashboard
          </span>
          <strong>{dashboard.counts.goLiveToday} launches to watch today</strong>
          <p>Plan the day, rebalance coverage, review the timeline, and keep every launch window visible.</p>
          <span className="card-action">Open manager control</span>
        </Link>
        <Link className={`hero-card ${roleConfig.primaryHref === "/onsite" ? "hero-card-priority" : ""}`} href="/onsite">
          <span className="card-kicker">
            <UsersRound size={16} />
            Onsite workspace
          </span>
          <strong>{availableOnsiteUsers.length} onsite users in today</strong>
          <p>Select your name, check what must go live, what still needs briefing, and what is coming next.</p>
          <span className="card-action">Open onsite boards</span>
        </Link>
        <Link className="hero-card" href="/calendar">
          <span className="card-kicker">
            <CalendarRange size={16} />
            Calendar workspace
          </span>
          <strong>Shared planner, availability, and impact views</strong>
          <p>Check Q2 HW, P1, Topical, availability calendars, and conflict impact in one place with month and timeline views.</p>
          <span className="card-action">Open calendar workspace</span>
        </Link>
      </section>

      <section className="home-summary-grid">
        <article className="panel home-note-card">
          <div className="panel-header">
            <h2 className="panel-title">
              <Rocket size={16} />
              Launch pulse
            </h2>
          </div>
          <p className="home-note-copy">
            {dashboard.counts.goLiveToday > 0
              ? `${dashboard.counts.goLiveToday} tasks are scheduled to go live today and ${dashboard.counts.goLiveTomorrow} are already lined up for tomorrow.`
              : "No launches are queued for today, so this is a good window to tidy upcoming work and review delayed items."}
          </p>
        </article>

        <article className="panel home-note-card">
          <div className="panel-header">
            <h2 className="panel-title">
              <AlertOctagon size={16} />
              Risk watch
            </h2>
          </div>
          <p className="home-note-copy">
            {dashboard.counts.impactedCoverage > 0
              ? `${dashboard.counts.impactedCoverage} tasks need coverage decisions and ${dashboard.counts.overdueBriefs} briefs are already overdue.`
              : "Coverage is stable right now. Use the manager log and planner to keep the next few days clean."}
          </p>
        </article>
      </section>

      <section className="panel home-team-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <BriefcaseBusiness size={16} />
            Onsite team
          </h2>
          <span>{availableOnsiteUsers.length} in today</span>
        </div>
        <div className="owner-grid">
          {onsiteUsers.map((user) => (
            <article key={user.userId} className="owner-card owner-card-home">
              <div className="owner-card-head">
                <Avatar avatarUrl={user.avatarUrl} flairRole={user.role} name={user.name} />
              </div>
              <AvailabilityBadge user={user} />
              <strong>{user.name}</strong>
              <p>
                {user.market} · {user.email}
              </p>
              <span className="card-action">{user.availabilityStatus === "out" ? "Currently out" : "Ready for launch work"}</span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
