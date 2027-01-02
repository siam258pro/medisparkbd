import type { Metadata } from "next";
import BrandAmbassadorSessionDetail from "@/components/admin/BrandAmbassadorSessionDetail";

export const metadata: Metadata = {
  title: "Brand Ambassador Session — MediSpark Admin",
  description: "Manage the Brand Ambassadors of this session.",
};

export default async function BrandAmbassadorSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return (
    <BrandAmbassadorSessionDetail sessionId={decodeURIComponent(sessionId)} />
  );
}
