import type { AgentConfig } from "./types";

/** Ce poate folosi efectiv agentul: scrisul de mesaje și memoria sunt doar pentru agenții interni. */
export function effectiveCapabilities(c: AgentConfig) {
  const intern = c.audience === "intern";
  return {
    leads: c.capabilities.leads,
    handoff: c.capabilities.handoff,
    drafts: intern && c.capabilities.drafts,
    memory: intern && c.capabilities.memory,
    webSearch: c.capabilities.webSearch,
  };
}

export const CAP_LABEL = {
  leads: "Preia cereri",
  handoff: "Predă unui om",
  drafts: "Scrie mesaje",
  memory: "Memorie",
  webSearch: "Caută pe web",
} as const;
