import { Megaphone } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function CampaignsPage() {
  return (
    <PlaceholderPage
      icon={Megaphone}
      milestone="MILESTONE 4"
      title="Campaigns"
      description="Plan and launch multi-channel campaigns across WhatsApp, Instagram, Google and email."
      bullets={[
        "Channels connect through a single adapter interface",
        "Providers run as “Simulated” until you connect a real account",
        "Nothing is published without a human approval",
      ]}
    />
  );
}
