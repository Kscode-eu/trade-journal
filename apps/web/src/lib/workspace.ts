import { normalizeArrangement, type DashboardArrangement } from "./dashboard-layout";
import { type Impact } from "./macro-calendar";

// Settings is pinned separately so a hidden page can always be restored.
export const pages = {
  "/": "Dashboard",
  "/macro-news": "Macro news",
  "/calendar": "Calendar",
  "/journal": "Daily journal",
  "/weekly-review": "Weekly review",
  "/trades": "Trades",
  "/markets": "Markets",
  "/options": "Option Visualizer",
  "/reports": "Reports",
  "/prop-firms": "Prop firms",
  "/notebook": "Notebook",
  "/research": "Research",
  "/playbooks": "Playbooks",
  "/progress": "Progress",
  "/missed": "Missed trades",
  "/import": "Import",
  "/accounts": "Accounts",
} as const;
export type PagePath = keyof typeof pages;
export const ranges = ["7d", "30d", "90d", "ytd", "all"] as const;
export interface Workspace {
  sidebar: DashboardArrangement;
  range: (typeof ranges)[number];
  impact: Impact;
  showNews: boolean;
}
export const defaults: Workspace = {
  sidebar: normalizeArrangement(null, Object.keys(pages)),
  range: "all",
  impact: "Medium",
  showNews: true,
};
