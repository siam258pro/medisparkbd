import type { Metadata } from "next";
import ManualRankingManager from "@/components/admin/ManualRankingManager";

export const metadata: Metadata = {
  title: "Manual Exam Ranking — Admin",
  description: "Manage exam-wise manual merit lists and rankings.",
};

export default function AdminManualRankingPage() {
  return <ManualRankingManager />;
}
