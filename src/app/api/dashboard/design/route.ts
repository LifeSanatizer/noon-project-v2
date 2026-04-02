import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { getDesignDashboard } from "@/lib/store";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager", "design"]);
    if (!auth.ok) return auth.response;

    const dashboard = await getDesignDashboard();
    return NextResponse.json(dashboard);
  } catch (error) {
    return toErrorResponse(error);
  }
}
