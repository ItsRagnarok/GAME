import { PageHeader } from "@/components/ui";
import { Chat } from "./chat";

export default function AssistantPage() {
  return (
    <>
      <PageHeader
        title="Asistent"
        subtitle="Calfa citește lucrările, clienții și facturile firmei și pregătește mesaje pentru aprobare."
      />
      <Chat />
    </>
  );
}
