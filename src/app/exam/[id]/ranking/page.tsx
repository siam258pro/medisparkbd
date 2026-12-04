import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getManualRankingForExam } from "@/lib/manual-ranking";
import PublicExamRankingView from "@/components/exam/PublicExamRankingView";

export const dynamic = "force-dynamic";

type RankingPageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: RankingPageProps): Promise<Metadata> {
  const { id } = await params;
  const data = await getManualRankingForExam(id).catch(() => null);
  return {
    title: data?.exam ? `Ranking — ${data.exam.title}` : "Exam Ranking",
    description: data?.exam
      ? `Official merit list and ranking for ${data.exam.title}.`
      : "Exam ranking",
  };
}

export default async function ExamPublicRankingPage({ params }: RankingPageProps) {
  const { id } = await params;
  const data = await getManualRankingForExam(id);
  if (!data.exam) {
    notFound();
  }

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <PublicExamRankingView
          exam={data.exam}
          enabled={data.enabled}
          entries={data.enabled ? data.entries : []}
        />
      </section>
    </main>
  );
}
