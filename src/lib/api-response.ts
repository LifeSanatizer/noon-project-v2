import { NextResponse } from "next/server";
import { isAppError } from "@/lib/errors";

export function toErrorResponse(error: unknown) {
  if (isAppError(error)) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }

  return NextResponse.json({ error: "Unexpected server error", code: "INTERNAL_ERROR" }, { status: 500 });
}
