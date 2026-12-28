import type { Metadata } from "next";
import QaPageClient from "@/components/auth/QaPageClient";
import { fetchQaBrowseSubjects, fetchQaQuestions } from "@/lib/qa-store";
import { fetchQaAskCardSettings } from "@/lib/qa-ask-card-settings";

export const metadata: Metadata = {
  title: "Q&A",
  description:
    "MediSpark Q&A — select a subject, view community questions and teacher answers, and ask your own questions.",
};

export const revalidate = 300;

export default async function QaPage({
  searchParams,
}: {
  searchParams?: Promise<{ subject?: string | string[] }>;
}) {
  const [dbSubjects, questions, askCardSettings] = await Promise.all([
    fetchQaBrowseSubjects(),
    fetchQaQuestions({}),
    fetchQaAskCardSettings(),
  ]);
  // Guideline is a built-in static card, not DB-managed.
  const subjects = [
    ...dbSubjects,
    { id: "guideline", name: "Guideline", order: 9999 },
  ];
  // Deep-link support (`/qa?subject=<id>`): validate server-side so the
  // first paint already shows the subject — Back then falls back to `/qa`.
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawSubject = resolvedParams?.subject;
  const requestedSubject = Array.isArray(rawSubject) ? rawSubject[0] : rawSubject;
  const validIds = new Set(subjects.map((subject) => subject.id));
  const initialSubjectId =
    requestedSubject && validIds.has(requestedSubject) ? requestedSubject : null;

  return (
    <main className="flex-1 bg-dark-950">
      <section className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <QaPageClient subjects={subjects} questions={questions} askCardSettings={askCardSettings} initialSubjectId={initialSubjectId} />
      </section>
    </main>
  );
}
