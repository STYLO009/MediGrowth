import { Users } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function LeadsPage() {
  return (
    <PlaceholderPage
      icon={Users}
      milestone="MILESTONE 5"
      title="Leads & consent"
      description="Track enquiries and follow-ups with consent and opt-outs recorded per contact. No diagnosis, ever."
      bullets={[
        "Consent and opt-out recorded per contact, honoured everywhere",
        "Follow-up reminders tied to each lead",
        "Agents never offer medical advice or diagnoses",
      ]}
    />
  );
}
