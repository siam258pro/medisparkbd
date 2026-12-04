import { NextRequest, NextResponse } from "next/server";
import { getFirebaseUser } from "@/lib/auth-api";
import { getExamResultScript } from "@/lib/exam-taking";
import { parseExamVersion } from "@/lib/exam-result-language";
import { fetchExamById } from "@/lib/exams-admin";
import { isExamResultLocked } from "@/lib/exam-result-policy";

export const dynamic = "force-dynamic";

/**
 * GET /api/exams/[id]/result — the student's OWN answer script for their most
 * recent submitted attempt (chosen + correct answers). Only exists AFTER a
 * submission; during an active exam there is nothing to reveal.
 * Ownership is enforced (caller uid only). The standalone /exam/[id]/result
 * page itself is admin-only; students view results from their dashboard.
 * Optional exam_version=en|bn is a legacy fallback; the stored medium wins.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getFirebaseUser(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const versions = request.nextUrl.searchParams.getAll("exam_version");
  const requestedVersion = parseExamVersion(versions[0]);
  if (versions.length > 1 || (versions.length === 1 && !requestedVersion)) {
    return NextResponse.json(
      { error: "Invalid exam_version. Must be 'en' or 'bn'." },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const exam = await fetchExamById(id).catch(() => null);
  const lock = isExamResultLocked(exam);
  if (lock.locked) {
    return NextResponse.json(
      {
        error: "Result and answer sheet will be available after the exam ends.",
        resultLocked: true,
        resultAvailableAt: lock.availableAt,
        examName: exam?.title ?? null,
      },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }
  const script = await getExamResultScript(id, user.uid, requestedVersion);
  if (!script) {
    return NextResponse.json(
      { error: "No submitted result found for this exam yet." },
      { status: 404 },
    );
  }

  return NextResponse.json(script, {
    headers: { "Cache-Control": "no-store" },
  });
}
