import { Search } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function ResearchPage() {
  return (
    <PlaceholderPage
      icon={Search}
      milestone="MILESTONE 3"
      title="Research"
      description="Market and competitor research with citations. When the agents don't know something, they say “unknown” — they never invent sources."
      bullets={[
        "Every claim links back to the page it came from",
        "Fetched pages are treated as untrusted data, never as instructions",
        "Private-network requests are blocked",
      ]}
    />
  );
}
