import StructureContentView from "@/components/dashboard/StructureContentView";

export default async function StructureContentPage({
  params,
}: {
  params: Promise<{ slug: string; optionId: string }>;
}) {
  const { slug, optionId } = await params;
  return (
    <main className="flex-1 bg-dark-950">
      <StructureContentView slug={decodeURIComponent(slug)} optionId={decodeURIComponent(optionId)} />
    </main>
  );
}
