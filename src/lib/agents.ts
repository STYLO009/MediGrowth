/**
 * Single source of truth for the 7 AI agents.
 * Used by the hero 3D scene, the AI Agents section and the dashboard preview.
 */
export type Agent = {
  id: string;
  name: string;
  /** Short label used on tight surfaces (3D node, mobile list). */
  short: string;
  /** One-sentence role shown in the detail panel. */
  role: string;
  /** Exactly three concrete capabilities shown in the detail panel. */
  capabilities: [string, string, string];
  /** Orbit angle in degrees for the hero scene. */
  angle: number;
  /** Node colour for the hero scene. */
  color: string;
};

export const AGENTS: Agent[] = [
  {
    id: "market-research",
    name: "Market Research",
    short: "Research",
    role: "Maps the local market around your specialities — competitors, demand patterns and where attention is going.",
    capabilities: [
      "Scans competitor positioning and offers in your catchment",
      "Groups audience demand by speciality and location",
      "Summarises channel activity into a weekly brief",
    ],
    angle: 0,
    color: "#38E1FF",
  },
  {
    id: "growth-strategy",
    name: "Growth Strategy",
    short: "Strategy",
    role: "Turns research into a channel plan with priorities, sensible budget ranges and a timeline.",
    capabilities: [
      "Drafts channel mixes matched to your goals and budget",
      "Sequences campaigns around seasons and local events",
      "Revises the plan when new evidence arrives",
    ],
    angle: 51.43,
    color: "#7C5CFF",
  },
  {
    id: "content-creation",
    name: "Content Creation",
    short: "Content",
    role: "Drafts posts, pages and emails in your brand voice so nothing starts from a blank page.",
    capabilities: [
      "Writes social posts, landing pages and email sequences",
      "Keeps a consistent tone across every channel",
      "Offers alternative drafts for you to compare",
    ],
    angle: 102.86,
    color: "#38E1FF",
  },
  {
    id: "campaign-management",
    name: "Campaign Management",
    short: "Campaigns",
    role: "Assembles approved assets into campaign briefs and schedules them across your chosen channels.",
    capabilities: [
      "Builds campaign briefs from approved assets",
      "Schedules releases across channels and dates",
      "Pauses or adjusts flights when you ask",
    ],
    angle: 154.29,
    color: "#7C5CFF",
  },
  {
    id: "lead-management",
    name: "Lead Management",
    short: "Leads",
    role: "Sorts incoming enquiries, tags them by interest and stage, and routes them to the right person.",
    capabilities: [
      "Captures enquiries from forms and channels",
      "Tags leads by interest, stage and source",
      "Drafts follow-up reminders for your team",
    ],
    angle: 205.71,
    color: "#38E1FF",
  },
  {
    id: "analytics",
    name: "Analytics",
    short: "Analytics",
    role: "Tracks campaign performance and explains, in plain language, what changed between periods.",
    capabilities: [
      "Reports reach, enquiries and conversion paths",
      "Compares periods, channels and campaigns",
      "Flags anomalies that deserve a closer look",
    ],
    angle: 257.14,
    color: "#7C5CFF",
  },
  {
    id: "compliance-guardian",
    name: "Compliance Guardian",
    short: "Compliance",
    role: "Reviews drafts for risky claims and consent gaps before anything reaches your approval queue.",
    capabilities: [
      "Flags unverifiable claims inside drafts",
      "Checks consent and opt-out language",
      "Records what was reviewed and when",
    ],
    angle: 308.57,
    color: "#38E1FF",
  },
];

export const SUPERVISOR = {
  name: "Supervisor",
  description:
    "Coordinates the agents, keeps work in order and routes every output to a human for approval.",
} as const;
