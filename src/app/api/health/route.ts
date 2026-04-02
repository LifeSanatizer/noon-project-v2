import { NextResponse } from "next/server";
import { getGoogleSheetsReadiness } from "@/lib/google-sheets";
import { toErrorResponse } from "@/lib/api-response";

export async function GET() {
  try {
    const readiness = await getGoogleSheetsReadiness();
    return NextResponse.json(readiness, { status: readiness.ok ? 200 : 503 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
