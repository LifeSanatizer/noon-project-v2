import { redirect } from "next/navigation";
import { LockKeyhole } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { PageHeader } from "@/components/page-header";
import { getSession } from "@/lib/auth/server";
import { getConfiguredRoles, getDefaultPathForSession } from "@/lib/auth/shared";
import { getUsers } from "@/lib/store";

type LoginPageProps = {
  searchParams?: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession();
  if (session) {
    redirect(getDefaultPathForSession(session));
  }

  const params = searchParams ? await searchParams : {};
  const roles = getConfiguredRoles();
  const users = await getUsers();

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
          <LoginForm error={params.error} nextPath={params.next || ""} roles={roles} users={users} />
        )}
      </section>
    </div>
  );
}
