import { Target } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function StrategyPage() {
  return (
    <PlaceholderPage
      icon={Target}
      milestone="MILESTONE 3"
      title="Strategy"
      description="A 30-day marketing plan built from your goal, research and business profile — with every estimate clearly labelled as an estimate."
      bullets={[
        "Flows directly from the goal you set",
        "Estimates are flagged as estimates, never presented as facts",
        "Feeds content generation and campaign planning",
      ]}
    />
  );
}
