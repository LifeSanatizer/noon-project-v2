import { redirect } from "next/navigation";
import { LockKeyhole, LogIn } from "lucide-react";
import { signInAction } from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/server";
import { getConfiguredRoles, getDefaultPathForRole } from "@/lib/auth/shared";

type LoginPageProps = {
  searchParams?: Promise<{ next?: string; error?: string }>;
};

const roleLabels = {
  manager: "Manager",
  onsite: "Onsite",
  design: "Design",
} as const;

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession();
  if (session) {
    redirect(getDefaultPathForRole(session.role));
  }

  const params = searchParams ? await searchParams : {};
  const roles = getConfiguredRoles();

  return (
    <div className="page-stack">
      <PageHeader
        title="Sign in"
        description="Use the shared internal access code for your role to open the tracker safely before Google Sheets goes live."
      />

      <section className="panel form-panel auth-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <LockKeyhole size={16} />
            Access control
          </h2>
          <span>{roles.length} configured roles</span>
        </div>

        {roles.length === 0 ? (
          <p className="empty-state">No auth roles are configured yet. Add the auth env vars before using this build.</p>
        ) : (
          <>
            {params.error === "invalid" ? <p className="auth-error">That role or access code was not accepted.</p> : null}
            <form action={signInAction} className="field-grid auth-grid">
              <input name="next" type="hidden" value={params.next || ""} />
              <label>
                Role
                <select defaultValue={roles[0]} name="role">
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {roleLabels[role]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Access code
                <input name="password" placeholder="Enter shared access code" required type="password" />
              </label>
              <button className="primary-button auth-submit" type="submit">
                <LogIn size={16} />
                Sign in
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
