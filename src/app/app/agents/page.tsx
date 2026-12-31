import { Bot } from "lucide-react";
import { PlaceholderPage } from "@/components/app/PlaceholderPage";

export default function AgentsPage() {
  return (
    <PlaceholderPage
      icon={Bot}
      milestone="MILESTONE 3"
      title="Agent network"
      description="Seven specialised agents plus a supervisor, each with typed inputs and outputs. Runs pause for your approval and resume exactly where they stopped — even after a restart."
      bullets={[
        "Live progress streamed over SSE while a run is active",
        "Run state stored in PostgreSQL, so nothing is lost on restart",
        "Invalid agent output is validated and retried twice, then fails clearly",
      ]}
    />
  );
}
