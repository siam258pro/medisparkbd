import { NextRequest, NextResponse } from "next/server";
import { requirePermission, requireAnyPermission } from "@/lib/admin";
import { logAdminAction } from "@/lib/administration";
import {
  fetchPublicExamRankedResults,
  fetchPublicExamResultHeader,
  fetchPublicExamResultStats,
  fetchPublicExamResultSummaries,
  fetchPublicExamStudentResult,
  type PublicExamResultRow,
} from "@/lib/public-exam-results";
import { getManualRankingForExam } from "@/lib/manual-ranking";
import { mergeAndRankExamResults } from "@/lib/manual-ranking-pure";

export const dynamic = "force-dynamic";

/**
 * Admin → Result Control → Public Exam Result.
 *   GET                                   → all conducted public exams (summary)
 *   GET ?examId=<id>                      → exam header stats + ranked participants
 *   GET ?examId=<id>&studentUid=<uid>     → ONE student's full result + answer sheet
 * Strictly exam-specific: every query is scoped by exam_id (and student_id).
 */
export async function GET(request: NextRequest) {
  const admin = await requireAnyPermission(request, ["manageExams", "manageResults"]);
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const examId = request.nextUrl.searchParams.get("examId")?.trim() ?? "";
  const studentUid =
    request.nextUrl.searchParams.get("studentUid")?.trim() ?? "";

  try {
    if (!examId) {
      return NextResponse.json(
        { exams: await fetchPublicExamResultSummaries() },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    if (studentUid) {
      const result = await fetchPublicExamStudentResult(examId, studentUid);
      if (!result) {
        return NextResponse.json(
          { error: "No result found for this student in this exam." },
          { status: 404 },
        );
      }
      await logAdminAction(
        admin,
        "public_exam.result.view",
        `exam=${examId} student=${studentUid}`,
        request,
      );
      return NextResponse.json({ result }, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const [header, stats, results, manualData] = await Promise.all([
      fetchPublicExamResultHeader(examId),
      fetchPublicExamResultStats(examId),
      fetchPublicExamRankedResults(examId),
      getManualRankingForExam(examId).catch(() => ({ exam: null, enabled: false, entries: [] })),
    ]);
    if (!header) {
      return NextResponse.json({ error: "Exam not found." }, { status: 404 });
    }

    let finalResults = results;
    let finalStats = stats;
    if (manualData.entries.length > 0) {
      const manualRows: PublicExamResultRow[] = manualData.entries.map((entry) => ({
        resultId: -entry.id,
        rank: entry.manualRank ?? null,
        studentUid: `manual-${entry.id}`,
        studentName: entry.studentName,
        studentId: entry.rollNumber,
        email: entry.institution,
        profilePictureUrl: null,
        institution: entry.institution,
        obtained: entry.obtainedMarks,
        totalMarks: entry.totalMarks ?? header.totalMarks,
        rawMarks: entry.obtainedMarks,
        negativeDeduction: 0,
        timerPenalty: 0,
        isSecondTimer: false,
        correctCount: -1,
        wrongCount: -1,
        unansweredCount: -1,
        timeTakenSeconds: null,
        startedAt: null,
        submittedAt: entry.createdAt,
        submissionType: "manual",
        isManual: true,
        manualEntryId: entry.id,
        manualRank: entry.manualRank,
        additionalInfo: entry.additionalInfo,
      }));
      finalResults = mergeAndRankExamResults([...results, ...manualRows]);
      const scores = finalResults.map((r) => r.obtained);
      const maxScore = scores.length > 0 ? Math.max(...scores) : null;
      const minScore = scores.length > 0 ? Math.min(...scores) : null;
      const avgScore =
        scores.length > 0
          ? Math.round((scores.reduce((s, v) => s + v, 0) / scores.length) * 100) / 100
          : null;
      finalStats = {
        participants: finalResults.length,
        completed: finalResults.length,
        autoSubmitted: stats?.autoSubmitted ?? 0,
        firstTimers: (stats?.firstTimers ?? 0) + manualRows.length,
        secondTimers: stats?.secondTimers ?? 0,
        highestMark: maxScore,
        lowestMark: minScore,
        averageMark: avgScore,
        averageTimeSeconds: stats?.averageTimeSeconds ?? null,
      };
    }

    return NextResponse.json(
      { exam: header, stats: finalStats, results: finalResults },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 },
    );
  }
}
