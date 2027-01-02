import { NextRequest, NextResponse } from "next/server";
import { requirePermissionResult } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  BrandAmbassadorError,
  addBrandAmbassador,
  getBrandAmbassadorSession,
  listSessionBrandAmbassadors,
  removeBrandAmbassador,
} from "@/lib/brand-ambassadors";

export const dynamic = "force-dynamic";

function unauthorized(
  status: "unauthenticated" | "forbidden",
): NextResponse {
  return NextResponse.json(
    {
      error:
        status === "unauthenticated"
          ? "Unauthenticated."
          : "You do not have permission to manage brand ambassadors.",
    },
    { status: status === "unauthenticated" ? 401 : 403 },
  );
}

/**
 * List a session's ambassadors (chronological serial numbers preserved even
 * when a search term is applied). Response: { session, total, ambassadors }.
 */
export async function GET(request: NextRequest) {
  const gate = await requirePermissionResult(request, "manageStudents");
  if (gate.status !== "ok") return unauthorized(gate.status);

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("sessionId")?.trim() ?? "";
  if (!sessionId) {
    return NextResponse.json({ error: "Missing session id." }, { status: 400 });
  }

  try {
    const session = await getBrandAmbassadorSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }
    const search = url.searchParams.get("search") ?? undefined;
    const { total, ambassadors, memberUids } =
      await listSessionBrandAmbassadors(sessionId, search);
    return NextResponse.json(
      { session, total, ambassadors, memberUids },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Could not load this session's ambassadors." },
      { status: 500 },
    );
  }
}

/** Add an existing registered MediSpark user to a session. */
export async function POST(request: NextRequest) {
  const gate = await requirePermissionResult(request, "manageStudents");
  if (gate.status !== "ok") return unauthorized(gate.status);

  const body = (await request.json().catch(() => null)) as {
    sessionId?: unknown;
    uid?: unknown;
  } | null;
  const sessionId =
    typeof body?.sessionId === "string" ? body.sessionId.trim() : "";
  const uid = typeof body?.uid === "string" ? body.uid.trim() : "";
  if (!sessionId || !uid) {
    return NextResponse.json(
      { error: "Session id and user id are required." },
      { status: 400 },
    );
  }

  try {
    await addBrandAmbassador(sessionId, uid, gate.user);
    await logAdminAction(
      gate.user,
      "brand_ambassador.add",
      `${sessionId}:${uid}`,
      request,
    );
    return NextResponse.json(
      { message: "Brand Ambassador added to this session." },
      { status: 201 },
    );
  } catch (error: unknown) {
    if (error instanceof BrandAmbassadorError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Could not add this Brand Ambassador." },
      { status: 500 },
    );
  }
}

/** Remove an ambassador from the current session (account stays untouched). */
export async function DELETE(request: NextRequest) {
  const gate = await requirePermissionResult(request, "manageStudents");
  if (gate.status !== "ok") return unauthorized(gate.status);

  const url = new URL(request.url);
  let sessionId = url.searchParams.get("sessionId")?.trim() ?? "";
  let uid = url.searchParams.get("uid")?.trim() ?? "";
  if (!sessionId || !uid) {
    const body = (await request.json().catch(() => null)) as {
      sessionId?: unknown;
      uid?: unknown;
    } | null;
    if (typeof body?.sessionId === "string") sessionId = body.sessionId.trim();
    if (typeof body?.uid === "string") uid = body.uid.trim();
  }
  if (!sessionId || !uid) {
    return NextResponse.json(
      { error: "Session id and user id are required." },
      { status: 400 },
    );
  }

  try {
    await removeBrandAmbassador(sessionId, uid);
    await logAdminAction(
      gate.user,
      "brand_ambassador.remove",
      `${sessionId}:${uid}`,
      request,
    );
    return NextResponse.json({
      message: "Brand Ambassador removed from this session.",
    });
  } catch (error: unknown) {
    if (error instanceof BrandAmbassadorError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    return NextResponse.json(
      { error: "Could not remove this Brand Ambassador." },
      { status: 500 },
    );
  }
}
