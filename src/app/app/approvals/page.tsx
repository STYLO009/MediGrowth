import { ShieldCheck } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function ApprovalsPage() {
  return (
    <PlaceholderPage
      icon={ShieldCheck}
      milestone="MILESTONE 3"
      title="Approvals"
      description="Review anything the agents produce before it reaches a customer. Editing a draft cancels its approval — an approval always binds to one exact version."
      bullets={[
        "Compliance Guardian applies fixed rules first, then the LLM",
        "Verdicts: pass, needs review, blocked — the LLM can never override a block",
        "Approving resumes the paused agent run",
      ]}
    />
  );
}
