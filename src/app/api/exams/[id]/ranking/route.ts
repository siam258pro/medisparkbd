import { NextRequest, NextResponse } from "next/server";
import { getManualRankingForExam } from "@/lib/manual-ranking";

export const dynamic = "force-dynamic";

/**
 * GET /api/exams/[id]/ranking — Public Exam Ranking endpoint.
 * Returns the manual ranking list ONLY when the admin has enabled Manual
 * Ranking for this exam. Does not touch or expose automatic exam_results.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!id || id.length > 64) {
    return NextResponse.json({ error: "Invalid exam id." }, { status: 400 });
  }
  try {
    const data = await getManualRankingForExam(id);
    if (!data.exam) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }
    if (!data.enabled) {
      return NextResponse.json(
        { exam: data.exam, enabled: false, entries: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      {
        exam: data.exam,
        enabled: true,
        entries: data.entries,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to load exam ranking." },
      { status: 500 },
    );
  }
}
