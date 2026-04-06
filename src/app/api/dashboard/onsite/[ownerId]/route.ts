import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { getOnsiteDashboard } from "@/lib/store";

type RouteProps = {
  params: Promise<{ ownerId: string }>;
};

export async function GET(_request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(_request, ["manager", "onsite"]);
    if (!auth.ok) return auth.response;

    const { ownerId } = await params;
    if (auth.session.role === "onsite" && auth.session.userId && auth.session.userId !== ownerId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const dashboard = await getOnsiteDashboard(ownerId);

    if (!dashboard) {
      return NextResponse.json({ error: "Owner not found" }, { status: 404 });
    }

    return NextResponse.json(dashboard);
  } catch (error) {
    return toErrorResponse(error);
  }
}
