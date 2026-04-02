import { AlarmClockCheck, Palette } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TaskTable } from "@/components/task-table";
import { getTasks, getUsers } from "@/lib/store";
import { buildDesignDashboard } from "@/lib/task-utils";

export default async function DesignPage() {
  const [tasks, users] = await Promise.all([getTasks(), getUsers()]);
  const dashboard = buildDesignDashboard(tasks);

  return (
    <div className="page-stack">
      <PageHeader
        title="Design queue"
        description="Track briefed tasks awaiting final assets and surface any checks that are due today."
        backHref="/"
      />

      <section className="inline-summary">
        <article>
          <strong>{dashboard.pendingAssets.length}</strong>
          <span>Active design tasks</span>
        </article>
        <article>
          <strong>{dashboard.checksToday.length}</strong>
          <span>Checks due today</span>
        </article>
      </section>

      <div className="content-grid">
        <TaskTable
          icon={AlarmClockCheck}
          title="Checks due today"
          tasks={dashboard.checksToday}
          users={users}
          emptyMessage="Nothing is due for design follow-up today."
        />
        <TaskTable
          icon={Palette}
          title="All pending assets"
          tasks={dashboard.pendingAssets}
          users={users}
          emptyMessage="No active design work is waiting on assets."
        />
      </div>
    </div>
  );
}
