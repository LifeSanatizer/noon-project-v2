import { NextResponse } from "next/server";
import { toErrorResponse } from "@/lib/api-response";
import { requireRequestRole } from "@/lib/auth/route";
import { deleteUser, getUserById, updateUser } from "@/lib/store";
import { getValidationErrorMessage, userUpdateSchema } from "@/lib/validation";

type RouteProps = {
  params: Promise<{ userId: string }>;
};

export async function GET(_request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(_request, ["manager", "onsite", "design"]);
    if (!auth.ok) return auth.response;

    const { userId } = await params;
    const user = await getUserById(userId);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { userId } = await params;
    const parsed = userUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: getValidationErrorMessage(parsed.error) }, { status: 400 });
    }

    const user = await updateUser(userId, parsed.data, {
      actor: auth.session.userName || "Manager",
      source: "Users API",
    });
    return NextResponse.json(user);
  } catch (error) {
    return toErrorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: RouteProps) {
  try {
    const auth = await requireRequestRole(request, ["manager"]);
    if (!auth.ok) return auth.response;

    const { userId } = await params;
    if (auth.session.userId && auth.session.userId === userId) {
      return NextResponse.json({ error: "You cannot delete the manager profile currently signed in." }, { status: 409 });
    }

    await deleteUser(userId, {
      actor: auth.session.userName || "Manager",
      source: "Users API",
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toErrorResponse(error);
  }
}
