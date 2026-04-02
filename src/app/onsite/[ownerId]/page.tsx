import Link from "next/link";
import { Archive, BriefcaseBusiness, CalendarDays, Rocket, SquareCheckBig } from "lucide-react";
import { updateUserAvailabilityAction } from "@/app/actions";
import { AvailabilityBadge } from "@/components/availability-badge";
import { AvailabilityToggle } from "@/components/availability-toggle";
import { PageHeader } from "@/components/page-header";
import { TaskTable } from "@/components/task-table";
import { getTasks, getUsers } from "@/lib/store";
import { buildOnsiteDashboard } from "@/lib/task-utils";

type OnsitePageProps = {
  params: Promise<{ ownerId: string }>;
};

export default async function OnsitePage({ params }: OnsitePageProps) {
  const { ownerId } = await params;
  const [tasks, users] = await Promise.all([getTasks(), getUsers()]);
  const owner = users.find((user) => user.userId === ownerId) ?? null;
  const dashboard = owner ? buildOnsiteDashboard(tasks, owner) : null;

  if (!dashboard) {
    return (
      <div className="page-stack">
        <PageHeader title="Onsite owner not found" description="Pick an existing owner from the home page." backHref="/" />
      </div>
    );
  }

  const submitAvailability = updateUserAvailabilityAction.bind(null, dashboard.owner.userId, "Onsite");

  return (
    <div className="page-stack">
      <PageHeader
        title={`${dashboard.owner.name} daily view`}
        description="Focus on go-live actions, briefs due today, and any work that is ready for deployment."
        backHref="/onsite"
        backLabel="Switch onsite user"
        meta={
          <div className="page-header-meta-block">
            <AvailabilityBadge user={dashboard.owner} />
            <AvailabilityToggle action={submitAvailability} compact user={dashboard.owner} />
          </div>
        }
      />

      <section className="inline-summary">
        <article>
          <strong>{dashboard.myGoLiveToday.length}</strong>
          <span>Go live today</span>
        </article>
        <article>
          <strong>{dashboard.myBriefToday.length}</strong>
          <span>Brief today</span>
        </article>
        <article>
          <strong>{dashboard.readyToDeploy.length}</strong>
          <span>Ready to deploy</span>
        </article>
      </section>

      <div className="content-grid">
        <TaskTable icon={Rocket} title="My go live today" tasks={dashboard.myGoLiveToday} users={users} />
        <TaskTable icon={BriefcaseBusiness} title="My brief today" tasks={dashboard.myBriefToday} users={users} />
        <TaskTable icon={SquareCheckBig} title="Ready to deploy" tasks={dashboard.readyToDeploy} users={users} />
        <TaskTable icon={CalendarDays} title="Upcoming work" tasks={dashboard.upcoming} users={users} />
        <TaskTable icon={Archive} title="Past projects" tasks={dashboard.pastProjects} users={users} />
      </div>

      <Link className="secondary-link" href="/manager">
        Open manager dashboard
      </Link>
    </div>
  );
}
