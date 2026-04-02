import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ChevronRight, CircleAlert, UserRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { isUserOutToday } from "@/lib/task-utils";
import type { Task, User } from "@/lib/types";

type TaskTableProps = {
  title: string;
  tasks: Task[];
  users?: User[];
  emptyMessage?: string;
  icon?: LucideIcon;
  sectionId?: string;
};

export function TaskTable({
  title,
  tasks,
  users = [],
  emptyMessage = "No tasks in this section.",
  icon: Icon = CircleAlert,
  sectionId,
}: TaskTableProps) {
  const userMap = new Map(users.map((user) => [user.userId, user]));

  return (
    <section className="panel section-panel" id={sectionId}>
      <div className="panel-header">
        <h2 className="panel-title">
          <Icon size={16} />
          {title}
        </h2>
        <span>{tasks.length}</span>
      </div>

      {tasks.length === 0 ? (
        <p className="empty-state">{emptyMessage}</p>
      ) : (
        <div className="task-list">
          {tasks.map((task) => (
            <article
              className={`task-card task-card-priority-${task.priority.toLowerCase()} ${task.priority === "P0" && task.deploymentStatus === "Live" ? "task-card-live-glow" : ""}`}
              key={task.taskId}
            >
              <div className="task-card-top">
                <div>
                  <Link className="task-link" href={`/tasks/${task.taskId}`}>
                    {task.campaignName}
                    <ChevronRight size={14} />
                  </Link>
                  <div className="table-meta">
                    {task.brand} · {task.market}
                  </div>
                </div>
                <div className="task-card-badges">
                  <span className={`priority-chip priority-chip-${task.priority.toLowerCase()}`}>{task.priority}</span>
                  <span className={`status-chip ${task.finalAssetsLink ? "status-chip-ready" : "status-chip-pending"}`}>
                    {task.finalAssetsLink ? "Assets ready" : "Assets pending"}
                  </span>
                </div>
              </div>

              <div className="task-card-meta">
                <div className="task-meta-item">
                  <span>Owner</span>
                  <div className="pill-inline">
                    {task.assignedOwner ? (
                      <Avatar
                        avatarUrl={userMap.get(task.assignedOwner)?.avatarUrl}
                        flairRole={userMap.get(task.assignedOwner)?.role ?? "workspace"}
                        name={userMap.get(task.assignedOwner)?.name}
                        size="sm"
                      />
                    ) : (
                      <UserRound size={14} />
                    )}
                    {userMap.get(task.assignedOwner)?.name ?? "Unassigned"}
                  </div>
                  {task.assignedOwner && userMap.get(task.assignedOwner) && isUserOutToday(userMap.get(task.assignedOwner)!) ? (
                    <small className="task-owner-out">Out today</small>
                  ) : null}
                </div>

                <div className="task-meta-item">
                  <span>Start</span>
                  <strong>{task.requestedStartDate || "-"}</strong>
                </div>

                <div className="task-meta-item">
                  <span>Workflow</span>
                  <strong>{task.workflowStatus}</strong>
                </div>

                <div className="task-meta-item">
                  <span>Priority</span>
                  <strong className={`priority-text priority-text-${task.priority.toLowerCase()}`}>{task.priority}</strong>
                </div>

                <div className="task-meta-item">
                  <span>Request type</span>
                  <strong>{task.requestType}</strong>
                </div>

                <div className="task-meta-item">
                  <span>Launch state</span>
                  <strong>{task.deploymentStatus}</strong>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
