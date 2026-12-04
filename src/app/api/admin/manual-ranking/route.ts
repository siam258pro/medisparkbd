import { NextRequest, NextResponse } from "next/server";
import { requireAnyPermission } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  addManualRankingEntry,
  deleteManualRankingEntry,
  getManualRankingForExam,
  listExamsForManualRanking,
  setManualRankingEnabled,
  updateManualRankingEntry,
  validateManualRankingInput,
} from "@/lib/manual-ranking";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/manual-ranking
 *   - No examId: lists all exams with manual ranking enabled flag & entry counts.
 *   - ?examId=<id>: returns exam metadata, enabled flag, and tie-ranked entries.
 */
export async function GET(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageResults", "manageExams"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const examId = request.nextUrl.searchParams.get("examId")?.trim() ?? "";
  try {
    if (!examId) {
      const exams = await listExamsForManualRanking();
      return NextResponse.json({ exams }, { headers: { "Cache-Control": "no-store" } });
    }
    const data = await getManualRankingForExam(examId);
    if (!data.exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load manual ranking.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/** POST /api/admin/manual-ranking — add a new student ranking entry to an exam. */
export async function POST(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageResults", "manageExams"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  try {
    const input = validateManualRankingInput(body, true);
    const entries = await addManualRankingEntry(input, admin.uid);
    await logAdminAction(admin, "manual_ranking.add", `exam=${input.examId} student=${input.studentName}`, request);
    return NextResponse.json({ entries }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add student ranking.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** PUT /api/admin/manual-ranking — update an existing student ranking entry. */
export async function PUT(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageResults", "manageExams"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const id = Number(body?.id);
  if (!body || !Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid entry id is required." }, { status: 400 });
  }
  try {
    const input = validateManualRankingInput(body, false);
    const { examId, entries } = await updateManualRankingEntry(id, input);
    await logAdminAction(admin, "manual_ranking.update", `exam=${examId} id=${id}`, request);
    return NextResponse.json({ entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update student ranking.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** PATCH /api/admin/manual-ranking — enable or disable manual ranking for an exam. */
export async function PATCH(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageResults", "manageExams"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    examId?: unknown;
    enabled?: unknown;
  } | null;
  const examId = typeof body?.examId === "string" ? body.examId.trim() : "";
  if (!examId || typeof body?.enabled !== "boolean") {
    return NextResponse.json(
      { error: "examId (string) and enabled (boolean) are required." },
      { status: 400 },
    );
  }
  try {
    const enabled = await setManualRankingEnabled(examId, body.enabled, admin.uid);
    await logAdminAction(
      admin,
      "manual_ranking.toggle",
      `exam=${examId} enabled=${enabled}`,
      request,
    );
    return NextResponse.json({ examId, enabled });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update setting.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** DELETE /api/admin/manual-ranking — delete a student ranking entry by id. */
export async function DELETE(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageResults", "manageExams"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null;
  const queryId = request.nextUrl.searchParams.get("id");
  const id = Number(body?.id ?? queryId);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid entry id is required." }, { status: 400 });
  }
  try {
    const { examId, entries } = await deleteManualRankingEntry(id);
    await logAdminAction(admin, "manual_ranking.delete", `exam=${examId} id=${id}`, request);
    return NextResponse.json({ entries });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete student ranking.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
