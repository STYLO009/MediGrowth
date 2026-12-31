import { BarChart3 } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function AnalyticsPage() {
  return (
    <PlaceholderPage
      icon={BarChart3}
      milestone="MILESTONE 6"
      title="Analytics"
      description="Metrics computed in code from your real data — the LLM only explains what the numbers mean, it never invents them."
      bullets={[
        "Every number is computed, never hallucinated",
        "Demo data is clearly labelled as demo",
        "Explanations cite the exact metrics they reference",
      ]}
    />
  );
}
