import type { Metadata } from "next";
import BrandAmbassadorSessions from "@/components/admin/BrandAmbassadorSessions";

export const metadata: Metadata = {
  title: "Brand Ambassador — MediSpark Admin",
  description:
    "Manage session-based Brand Ambassadors from registered MediSpark users.",
};

export default function BrandAmbassadorPage() {
  return <BrandAmbassadorSessions />;
}
