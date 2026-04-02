import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { getManagerDashboard } from "@/lib/store";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const dashboard = await getManagerDashboard();
    return NextResponse.json(dashboard);
  } catch (error) {
    return toErrorResponse(error);
  }
}
