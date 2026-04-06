import {
  createTaskAction,
  createUserAction,
  deleteUserAction,
  updateTaskCoverageAction,
  updateUserAction,
  updateUserAvailabilityAction,
} from "@/app/actions";
import {
  AlertOctagon,
  CalendarClock,
  CirclePause,
  LayoutDashboard,
  PenLine,
  Shuffle,
  Rocket,
  SquareUserRound,
  TimerReset,
  UserRoundPlus,
  UserRoundX,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { AvailabilityToggle } from "@/components/availability-toggle";
import { Avatar } from "@/components/avatar";
import { ManagerActivityLog } from "@/components/manager-activity-log";
import { ManagerGanttChart } from "@/components/manager-gantt-chart";
import { PageHeader } from "@/components/page-header";
import { SearchableSelectField } from "@/components/searchable-select-field";
import { StatCard } from "@/components/stat-card";
import { TaskTable } from "@/components/task-table";
import { requireRoleAccess } from "@/lib/auth/server";
import { todayIso } from "@/lib/date";
import { markets, priorities, requestTypes, workflowStatuses } from "@/lib/types";
import { getActivityLog, getTasks, getUsers } from "@/lib/store";
import { buildManagerDashboard, isUserOutToday } from "@/lib/task-utils";

export default async function ManagerPage() {
  const session = await requireRoleAccess(["manager"]);
  const [users, tasks, activityLog] = await Promise.all([getUsers(), getTasks(), getActivityLog()]);
  const dashboard = buildManagerDashboard(tasks, users);
  const onsiteUsers = users.filter((user) => user.role === "onsite" && user.isActive);
  const availableOnsiteUsers = onsiteUsers.filter((user) => !isUserOutToday(user));
  const managedUsers = [...users].sort((left, right) => {
    if (left.isActive !== right.isActive) return Number(right.isActive) - Number(left.isActive);
    if (left.role !== right.role) return left.role.localeCompare(right.role);
    return left.name.localeCompare(right.name);
  });
  const today = todayIso();

  return (
    <div className="page-stack">
      <PageHeader
        title="Manager dashboard"
        description="Track what goes live today, what needs briefing, and what is slipping across the onsite workflow."
        backHref="/"
      />

      <ManagerGanttChart tasks={tasks} users={users} />

      <section className="stats-grid">
        <StatCard icon={Rocket} label="Go live today" value={dashboard.counts.goLiveToday} href="#go-live-today" />
        <StatCard icon={CalendarClock} label="Go live tomorrow" value={dashboard.counts.goLiveTomorrow} href="#go-live-tomorrow" />
        <StatCard icon={TimerReset} label="Next 7 days" value={dashboard.counts.goLiveNext7Days} href="#go-live-next-7-days" />
        <StatCard icon={PenLine} label="Briefs due today" value={dashboard.counts.briefsDueToday} tone="warning" href="#briefs-due-today" />
        <StatCard icon={AlertOctagon} label="Overdue briefs" value={dashboard.counts.overdueBriefs} tone="danger" href="#overdue-briefs" />
        <StatCard icon={LayoutDashboard} label="Design checks today" value={dashboard.counts.designChecksToday} href="#design-checks-today" />
        <StatCard icon={CirclePause} label="Delayed or snoozed" value={dashboard.counts.delayedOrSnoozed} tone="warning" href="#delayed-or-snoozed" />
        <StatCard icon={SquareUserRound} label="Unassigned" value={dashboard.counts.unassigned} tone="danger" href="#unassigned-tasks" />
        <StatCard icon={UserRoundX} label="Out today" value={dashboard.counts.outToday} tone="warning" href="#onsite-availability" />
        <StatCard icon={Shuffle} label="Coverage needed" value={dashboard.counts.impactedCoverage} tone="danger" href="#coverage-needed" />
      </section>

      <ManagerActivityLog entries={activityLog} />

      <section>
        <form action={createTaskAction} className="panel form-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Rocket size={16} />
              Create task
            </h2>
            <span>MVP</span>
          </div>
          <div className="field-grid">
            <label>
              Campaign name
              <input name="campaignName" required />
            </label>
            <label>
              Brand
              <input name="brand" />
            </label>
            <label>
              Category
              <input name="category" />
            </label>
            <SearchableSelectField
              fullWidth
              label="Request type"
              name="requestType"
              options={requestTypes.map((requestType) => ({ value: requestType, label: requestType }))}
              value="Top Carousel"
            />
            <label>
              Market
              <select defaultValue="UAE" name="market">
                {markets.map((market) => (
                  <option key={market} value={market}>
                    {market}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select defaultValue="P2" name="priority">
                {priorities.map((priority) => (
                  <option key={priority} value={priority}>
                    {priority}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Workflow status
              <select defaultValue="wip" name="workflowStatus">
                {workflowStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <SearchableSelectField
              label="Assigned owner"
              name="assignedOwner"
              options={[{ value: "", label: "Unassigned" }, ...onsiteUsers.map((user) => ({ value: user.userId, label: user.name, keywords: `${user.market} ${user.email}` }))]}
              value=""
            />
            <SearchableSelectField
              label="Backup owner"
              name="backupOwner"
              options={[{ value: "", label: "None" }, ...onsiteUsers.map((user) => ({ value: user.userId, label: user.name, keywords: `${user.market} ${user.email}` }))]}
              value=""
            />
            <label>
              Requested start
              <input name="requestedStartDate" type="date" />
            </label>
            <label>
              Requested end
              <input name="requestedEndDate" type="date" />
            </label>
            <label>
              Commercial requester
              <input name="commercialRequester" />
            </label>
            <label className="full-width">
              Brand / manager Drive links
              <div className="stacked-inputs">
                <input name="brandAssetsLink" placeholder="Drive link 1" type="url" />
                <input name="additionalDriveLink1" placeholder="Drive link 2" type="url" />
                <input name="additionalDriveLink2" placeholder="Drive link 3" type="url" />
                <input name="additionalDriveLink3" placeholder="Drive link 4" type="url" />
              </div>
            </label>
            <label className="full-width">
              Notes
              <textarea name="notes" rows={4} />
            </label>
          </div>
          <button className="primary-button" type="submit">
            Create task
          </button>
        </form>
      </section>

      <details className="panel panel-collapsible">
        <summary className="panel-collapsible-summary">
          <span className="panel-title">
            <UserRoundPlus size={16} />
            Add user
          </span>
          <span>Rare admin action</span>
        </summary>

        <form action={createUserAction} className="compact-admin-form">
          <div className="field-grid compact-field-grid">
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              Email
              <input name="email" type="email" />
            </label>
            <label>
              Role
              <select defaultValue="onsite" name="role">
                <option value="onsite">Onsite</option>
                <option value="manager">Manager</option>
                <option value="design">Design</option>
              </select>
            </label>
            <label>
              Market
              <input defaultValue="UAE" name="market" />
            </label>
            <label>
              Time zone
              <input defaultValue="Asia/Dubai" name="timeZone" />
            </label>
            <label>
              Phone
              <input name="phone" />
            </label>
            <label className="full-width">
              Profile image URL
              <input name="avatarUrl" />
            </label>
          </div>
          <button className="secondary-button" type="submit">
            Add user
          </button>
        </form>
      </details>

      <section className="panel section-panel" id="user-management">
        <div className="panel-header">
          <h2 className="panel-title">
            <SquareUserRound size={16} />
            User management
          </h2>
          <span>{managedUsers.length} users</span>
        </div>

        <div className="user-admin-grid">
          {managedUsers.map((user) => {
            const submitUserUpdate = updateUserAction.bind(null, user.userId);
            const submitUserDelete = deleteUserAction.bind(null, user.userId);
            const isCurrentManager = session.userId === user.userId;

            return (
              <details className="user-admin-card" key={user.userId}>
                <summary className="user-admin-summary">
                  <div className="pill-inline">
                    <Avatar avatarUrl={user.avatarUrl} flairRole={user.role} name={user.name} />
                    <div className="availability-user-copy">
                      <strong>{user.name}</strong>
                      <span>
                        {user.role} · {user.market} · {user.email || "No email"}
                      </span>
                    </div>
                  </div>
                  <div className="user-admin-summary-meta">
                    <span className={user.isActive ? "status-chip status-chip-ready" : "status-chip status-chip-pending"}>
                      {user.isActive ? "Active" : "Inactive"}
                    </span>
                    <span className="status-chip">{user.userId}</span>
                  </div>
                </summary>

                <form action={submitUserUpdate} className="compact-admin-form user-admin-form">
                  <div className="field-grid compact-field-grid">
                    <label>
                      Name
                      <input defaultValue={user.name} name="name" required />
                    </label>
                    <label>
                      Email
                      <input defaultValue={user.email} name="email" type="email" />
                    </label>
                    <label>
                      Role
                      <select defaultValue={user.role} name="role">
                        <option value="onsite">Onsite</option>
                        <option value="manager">Manager</option>
                        <option value="design">Design</option>
                      </select>
                    </label>
                    <label>
                      Market
                      <input defaultValue={user.market} name="market" />
                    </label>
                    <label>
                      Time zone
                      <input defaultValue={user.timeZone || ""} name="timeZone" />
                    </label>
                    <label>
                      Phone
                      <input defaultValue={user.phone || ""} name="phone" />
                    </label>
                    <label>
                      Status
                      <select defaultValue={String(user.isActive)} name="isActive">
                        <option value="true">Active</option>
                        <option value="false">Inactive</option>
                      </select>
                    </label>
                    <label className="full-width">
                      Profile image URL
                      <input defaultValue={user.avatarUrl || ""} name="avatarUrl" />
                    </label>
                  </div>

                  <div className="user-admin-actions">
                    <button className="secondary-button activity-log-button" type="submit">
                      Save user
                    </button>
                    <button
                      className="danger-button activity-log-button"
                      disabled={isCurrentManager}
                      formAction={submitUserDelete}
                      formNoValidate
                      type="submit"
                    >
                      Delete user
                    </button>
                  </div>

                  {isCurrentManager ? (
                    <p className="user-admin-note">The manager profile currently signed in cannot be deleted from this panel.</p>
                  ) : null}
                </form>
              </details>
            );
          })}
        </div>
      </section>

      <section className="panel section-panel" id="onsite-availability">
        <div className="panel-header">
          <h2 className="panel-title">
            <UserRoundX size={16} />
            Onsite availability
          </h2>
          <span>{onsiteUsers.length} team members</span>
        </div>

        <div className="availability-grid">
          {onsiteUsers.map((user) => {
            const submitAvailability = updateUserAvailabilityAction.bind(null, user.userId, "Manager");

            return (
              <div className="availability-card" key={user.userId}>
                <div className="availability-card-head">
                  <div className="pill-inline">
                    <Avatar avatarUrl={user.avatarUrl} flairRole={user.role} name={user.name} />
                    <div className="availability-user-copy">
                      <strong>{user.name}</strong>
                      <span>
                        {user.market} · {user.email}
                      </span>
                    </div>
                  </div>
                  <AvailabilityBadge user={user} />
                </div>
                <AvailabilityToggle action={submitAvailability} user={user} />
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel section-panel" id="coverage-needed">
        <div className="panel-header">
          <h2 className="panel-title">
            <Shuffle size={16} />
            Out today and affected tasks
          </h2>
          <span>{dashboard.counts.impactedCoverage} tasks need coverage</span>
        </div>

        {dashboard.outTodayUsers.length === 0 ? (
          <p className="empty-state">Everyone is marked in today.</p>
        ) : (
          <div className="availability-summary-list">
            {dashboard.outTodayUsers.map((user) => {
              const impactedTasks = dashboard.sections.impactedCoverage.filter((task) => task.assignedOwner === user.userId);

              return (
                <article className="out-user-card" key={user.userId}>
                  <div className="availability-card-head">
                    <div className="pill-inline">
                      <Avatar avatarUrl={user.avatarUrl} flairRole={user.role} name={user.name} />
                      <div className="availability-user-copy">
                        <strong>{user.name}</strong>
                        <span>{user.availabilityNote || "Marked out today"}</span>
                      </div>
                    </div>
                    <AvailabilityBadge user={user} />
                  </div>

                  {impactedTasks.length === 0 ? (
                    <p className="empty-state">No go-live or briefing tasks are blocked by this absence today.</p>
                  ) : (
                    <div className="coverage-task-list">
                      {impactedTasks.map((task) => {
                        const submitCoverage = updateTaskCoverageAction.bind(null, task.taskId);

                        return (
                          <form action={submitCoverage} className="coverage-task-card" key={task.taskId}>
                            <div>
                              <strong>{task.campaignName}</strong>
                              <p className="table-meta">
                                {task.brand} · {task.market} · {task.requestedStartDate || task.briefDueDate}
                              </p>
                              <p className="coverage-task-reason">
                                {task.requestedStartDate === today ? "Go live today" : "Brief due today"}
                              </p>
                            </div>

                            <div className="field-grid compact-field-grid">
                              <label>
                                Reassign to available user
                                <select defaultValue="" name="reassignedOwner">
                                  <option value="">Keep current owner</option>
                                  {availableOnsiteUsers.map((candidate) => (
                                    <option key={candidate.userId} value={candidate.userId}>
                                      {candidate.name}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <label>
                                Or hold for days
                                <input defaultValue="0" min="0" name="holdDays" type="number" />
                              </label>
                            </div>

                            <button className="secondary-button" type="submit">
                              Save coverage action
                            </button>
                          </form>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="content-grid">
        <TaskTable icon={Rocket} title="Go live today" tasks={dashboard.sections.goLiveToday} users={users} sectionId="go-live-today" />
        <TaskTable icon={CalendarClock} title="Go live tomorrow" tasks={dashboard.sections.goLiveTomorrow} users={users} sectionId="go-live-tomorrow" />
        <TaskTable icon={TimerReset} title="Go live next 7 days" tasks={dashboard.sections.goLiveNext7Days} users={users} sectionId="go-live-next-7-days" />
        <TaskTable icon={PenLine} title="Briefs due today" tasks={dashboard.sections.briefsDueToday} users={users} sectionId="briefs-due-today" />
        <TaskTable icon={AlertOctagon} title="Overdue briefs" tasks={dashboard.sections.overdueBriefs} users={users} sectionId="overdue-briefs" />
        <TaskTable icon={LayoutDashboard} title="Design checks today" tasks={dashboard.sections.designChecksToday} users={users} sectionId="design-checks-today" />
        <TaskTable icon={CirclePause} title="Delayed or snoozed" tasks={dashboard.sections.delayedOrSnoozed} users={users} sectionId="delayed-or-snoozed" />
        <TaskTable icon={SquareUserRound} title="Unassigned tasks" tasks={dashboard.sections.unassigned} users={users} sectionId="unassigned-tasks" />
      </div>
    </div>
  );
}
