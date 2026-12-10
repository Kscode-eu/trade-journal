import { defaults, pages, ranges, type Workspace } from "@/lib/workspace";
import { impactRank } from "@/lib/macro-calendar";
import { normalizeArrangement } from "@/lib/dashboard-layout";
import { getSetting } from "./settings";
import { requireValue } from "./api";

export function parseWorkspace(value: unknown): Workspace {
  const w = value as Workspace | null;
  requireValue(
    w &&
      typeof w.showNews === "boolean" &&
      ranges.includes(w.range) &&
      typeof w.impact === "string" &&
      Object.hasOwn(impactRank, w.impact),
    "Choose valid workspace defaults.",
  );
  requireValue(
    w.sidebar &&
      [w.sidebar.order, w.sidebar.hidden].every(
        (list) =>
          Array.isArray(list) &&
          list.every((p) => typeof p === "string" && Object.hasOwn(pages, p)) &&
          list.length === new Set(list).size,
      ),
    "Choose valid sidebar pages.",
  );
  return {
    range: w.range,
    impact: w.impact,
    showNews: w.showNews,
    sidebar: normalizeArrangement(w.sidebar, Object.keys(pages)),
  };
}

export async function getWorkspace() {
  const raw = await getSetting("workspace");
  if (!raw) return defaults;
  const saved = JSON.parse(raw);
  return parseWorkspace({
    ...defaults,
    ...saved,
    sidebar: normalizeArrangement(saved.sidebar, Object.keys(pages)),
  });
}
