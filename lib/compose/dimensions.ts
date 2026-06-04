import type { DimensionKey } from "@/lib/loop/types";

export interface DimensionConfig {
  key: DimensionKey;
  label: string;
  options: string[];
}

export const DIMENSIONS: DimensionConfig[] = [
  {
    key: "audience",
    label: "Audience",
    options: ["Founders", "Tech professionals", "Executives", "Job seekers", "General feed"],
  },
  {
    key: "angle",
    label: "Hook / Angle",
    options: ["Personal story", "Contrarian take", "How-to / lesson", "Behind the scenes", "Data insight"],
  },
  {
    key: "tone",
    label: "Tone",
    options: ["Conversational", "Direct", "Thoughtful", "Bold", "Warm"],
  },
  {
    key: "goal",
    label: "Goal",
    options: ["Build authority", "Drive engagement", "Generate leads", "Share knowledge", "Inspire action"],
  },
  {
    key: "length",
    label: "Length",
    options: ["Short (~80w)", "Medium (~180w)", "Long (~300w)"],
  },
];
