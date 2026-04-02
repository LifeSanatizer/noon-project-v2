import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { createUser, getUsers } from "@/lib/store";
import { getValidationErrorMessage, userCreateSchema } from "@/lib/validation";

export async function GET(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager", "onsite", "design"]);
    if (!auth.ok) return auth.response;

    const users = await getUsers();
    return NextResponse.json(users);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const parsed = userCreateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const user = await createUser(parsed.data, { actor: "Manager", source: "Users API" });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return toErrorResponse(error);
  }
}
