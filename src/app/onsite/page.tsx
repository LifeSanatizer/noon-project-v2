import Link from "next/link";
import { ArrowRight, ClockArrowUp, UserRoundSearch } from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { Avatar } from "@/components/avatar";
import { PageHeader } from "@/components/page-header";
import { getUsers } from "@/lib/store";

export default async function OnsiteLandingPage() {
  const users = await getUsers();
  const onsiteUsers = users.filter((user) => user.role === "onsite" && user.isActive);

  return (
    <div className="page-stack">
      <PageHeader
        title="Onsite workspace"
        description="Choose your name to open your personal launch board with today, briefing, upcoming, and past project sections."
        backHref="/"
      />

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <UserRoundSearch size={16} />
            Select onsite user
          </h2>
          <span>{onsiteUsers.length}</span>
        </div>

        <div className="owner-grid">
          {onsiteUsers.map((user) => (
            <Link className="owner-card" href={`/onsite/${user.userId}`} key={user.userId}>
              <div className="owner-card-head">
                <Avatar avatarUrl={user.avatarUrl} flairRole={user.role} name={user.name} />
              </div>
              <AvailabilityBadge user={user} />
              <span className="card-kicker">
                <ClockArrowUp size={16} />
                {user.market}
              </span>
              <strong>{user.name}</strong>
              <p>{user.email}</p>
              <span className="card-action">
                Open workspace
                <ArrowRight size={14} />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
