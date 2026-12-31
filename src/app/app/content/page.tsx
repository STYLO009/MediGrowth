import { PenTool } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function ContentPage() {
  return (
    <PlaceholderPage
      icon={PenTool}
      milestone="MILESTONE 4"
      title="Content studio"
      description="Draft, edit and version content in English, Hindi and Bengali — with a compliance verdict attached to every version."
      bullets={[
        "Full version history for every draft",
        "Compliance result travels with the version it checked",
        "Editing a version invalidates any approval it had",
      ]}
    />
  );
}
