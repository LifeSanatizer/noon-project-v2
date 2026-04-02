import { FilePenLine, Trash2 } from "lucide-react";
import { deleteTaskAction, updateTaskAction } from "@/app/actions";
import { getSession } from "@/lib/auth/server";
import { PageHeader } from "@/components/page-header";
import { deploymentStatuses, markets, priorities, requestTypes, workflowStatuses } from "@/lib/types";
import { getTaskById, getUsers } from "@/lib/store";

type TaskDetailPageProps = {
  params: Promise<{ taskId: string }>;
};

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { taskId } = await params;
  const [task, users, session] = await Promise.all([getTaskById(taskId), getUsers(), getSession()]);
  const onsiteUsers = users.filter((user) => user.role === "onsite" && user.isActive);

  if (!task) {
    return (
      <div className="page-stack">
        <PageHeader title="Task not found" description="The requested task does not exist." backHref="/manager" />
      </div>
    );
  }

  const submitAction = updateTaskAction.bind(null, task.taskId);
  const removeAction = deleteTaskAction.bind(null, task.taskId);
  const canDelete = session?.role === "manager";

  return (
    <div className="page-stack">
      <PageHeader
        title={task.campaignName}
        description={`${task.brand} · ${task.market} · ${task.taskId}`}
        backHref="/manager"
        backLabel="Back to dashboard"
      />

      <section className="inline-summary">
        <article>
          <strong>{task.workflowStatus}</strong>
          <span>Workflow status</span>
        </article>
        <article>
          <strong>{task.deploymentStatus}</strong>
          <span>Deployment status</span>
        </article>
        <article>
          <strong>{task.designExpectedDate || "-"}</strong>
          <span>Design expected date</span>
        </article>
      </section>

      <form action={submitAction} className="panel form-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <FilePenLine size={16} />
            Edit task
          </h2>
          <span>Updates write to store or sheet</span>
        </div>
        <div className="field-grid">
          <label>
            Campaign name
            <input defaultValue={task.campaignName} name="campaignName" required />
          </label>
          <label>
            Brand
            <input defaultValue={task.brand} name="brand" />
          </label>
          <label>
            Category
            <input defaultValue={task.category} name="category" />
          </label>
          <label className="full-width">
            Request type
            <select defaultValue={task.requestType} name="requestType">
              {requestTypes.map((requestType) => (
                <option key={requestType} value={requestType}>
                  {requestType}
                </option>
              ))}
            </select>
          </label>
          <label>
            Market
            <select defaultValue={task.market} name="market">
              {markets.map((market) => (
                <option key={market} value={market}>
                  {market}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select defaultValue={task.priority} name="priority">
              {priorities.map((priority) => (
                <option key={priority} value={priority}>
                  {priority}
                </option>
              ))}
            </select>
          </label>
          <label>
            Workflow status
            <select defaultValue={task.workflowStatus} name="workflowStatus">
              {workflowStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label>
            Assigned owner
            <select defaultValue={task.assignedOwner} name="assignedOwner">
              <option value="">Unassigned</option>
              {onsiteUsers.map((user) => (
                <option key={user.userId} value={user.userId}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Backup owner
            <select defaultValue={task.backupOwner} name="backupOwner">
              <option value="">None</option>
              {onsiteUsers.map((user) => (
                <option key={user.userId} value={user.userId}>
                  {user.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Requested start
            <input defaultValue={task.requestedStartDate} name="requestedStartDate" type="date" />
          </label>
          <label>
            Requested end
            <input defaultValue={task.requestedEndDate} name="requestedEndDate" type="date" />
          </label>
          <label>
            Brief sent date
            <input defaultValue={task.briefSentDate} name="briefSentDate" type="date" />
          </label>
          <label>
            Design owner
            <input defaultValue={task.designOwner} name="designOwner" />
          </label>
          <label>
            Deployment status
            <select defaultValue={task.deploymentStatus} name="deploymentStatus">
              {deploymentStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label>
            Final assets link
            <input defaultValue={task.finalAssetsLink} name="finalAssetsLink" type="url" />
          </label>
          <label className="full-width">
            Brand / manager Drive links
            <div className="stacked-inputs">
              <input defaultValue={task.brandAssetsLink.split("\n")[0] || ""} name="brandAssetsLink" placeholder="Drive link 1" type="url" />
              <input defaultValue={task.brandAssetsLink.split("\n")[1] || ""} name="additionalDriveLink1" placeholder="Drive link 2" type="url" />
              <input defaultValue={task.brandAssetsLink.split("\n")[2] || ""} name="additionalDriveLink2" placeholder="Drive link 3" type="url" />
              <input defaultValue={task.brandAssetsLink.split("\n")[3] || ""} name="additionalDriveLink3" placeholder="Drive link 4" type="url" />
            </div>
          </label>
          <label>
            Actual go live date
            <input defaultValue={task.actualGoLiveDate} name="actualGoLiveDate" type="date" />
          </label>
          <label>
            Actual end date
            <input defaultValue={task.actualEndDate} name="actualEndDate" type="date" />
          </label>
          <label>
            Snooze until
            <input defaultValue={task.snoozeUntil} name="snoozeUntil" type="date" />
          </label>
          <label className="full-width">
            Notes
            <textarea defaultValue={task.notes} name="notes" rows={5} />
          </label>
        </div>
        <div className="task-detail-actions">
          <button className="primary-button" type="submit">
            Save task
          </button>
          {canDelete ? (
            <button className="danger-button" formAction={removeAction} type="submit">
              <Trash2 size={14} />
              Delete task
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
