import { CalendarDays } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function CalendarPage() {
  return (
    <PlaceholderPage
      icon={CalendarDays}
      milestone="MILESTONE 4"
      title="Content calendar"
      description="See everything scheduled across campaigns and channels in one place."
      bullets={[
        "Only approved content can be scheduled",
        "Fed by campaigns and the approvals queue",
        "Clear states for unscheduled, scheduled and published items",
      ]}
    />
  );
}
