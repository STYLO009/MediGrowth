import { Settings } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function SettingsPage() {
  return (
    <PlaceholderPage
      icon={Settings}
      milestone="MILESTONE 7"
      title="Settings"
      description="Organisation, team, security and integrations. Your business profile is editable today under “Business profile”."
      bullets={[
        "Team roles: owner, editor, reviewer, viewer — enforced server-side",
        "Integration tokens encrypted at rest",
        "Audit log of every sensitive action",
      ]}
    />
  );
}
