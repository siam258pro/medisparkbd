import { NextRequest, NextResponse } from "next/server";
import { requirePermissionResult } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  BrandAmbassadorError,
  createBrandAmbassadorSession,
  listBrandAmbassadorSessions,
} from "@/lib/brand-ambassadors";

export const dynamic = "force-dynamic";

/** List all Brand Ambassador sessions (with counts). */
export async function GET(request: NextRequest) {
  const gate = await requirePermissionResult(request, "manageStudents");
  if (gate.status !== "ok") {
    return NextResponse.json(
      {
        error:
          gate.status === "unauthenticated"
            ? "Unauthenticated."
            : "You do not have permission to manage brand ambassadors.",
      },
      { status: gate.status === "unauthenticated" ? 401 : 403 },
    );
  }

  try {
    const sessions = await listBrandAmbassadorSessions();
    return NextResponse.json(
      { sessions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load brand ambassador sessions." },
      { status: 500 },
    );
  }
}

/** Create a future session (e.g. 2031–2032). */
export async function POST(request: NextRequest) {
  const gate = await requirePermissionResult(request, "manageStudents");
  if (gate.status !== "ok") {
    return NextResponse.json(
      {
        error:
          gate.status === "unauthenticated"
            ? "Unauthenticated."
            : "You do not have permission to manage brand ambassadors.",
      },
      { status: gate.status === "unauthenticated" ? 401 : 403 },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    startYear?: unknown;
    endYear?: unknown;
  } | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const session = await createBrandAmbassadorSession(body);
    await logAdminAction(
      gate.user,
      "brand_ambassador.session.create",
      session.id,
      request,
    );
    return NextResponse.json({ session }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof BrandAmbassadorError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Could not create the session." },
      { status: 500 },
    );
  }
}
