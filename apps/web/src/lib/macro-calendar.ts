export const impactRank = { Low: 1, Medium: 2, High: 3 } as const;
export type Impact = keyof typeof impactRank;
export interface MacroEvent {
  id: string;
  title: string;
  at: number;
  impact: Impact;
  forecast: string;
  previous: string;
  actual?: string;
  actualSource?: "Forex Factory" | "TradingView";
}

export interface MacroCalendar {
  week: string;
  events: MacroEvent[];
}

const easternDay = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" });

/** Forex Factory's weekly export runs Sunday to Saturday in New York. */
export function calendarWeek(at: number) {
  const day = new Date(`${easternDay.format(at)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - day.getUTCDay());
  return day.toISOString().slice(0, 10);
}

export function parseCalendar(body: unknown, now: number): MacroCalendar {
  if (!Array.isArray(body)) throw new Error("Invalid calendar");
  const week = calendarWeek(now);
  const events = new Map<string, MacroEvent>();
  let current = false;
  for (const row of body) {
    if (!row || typeof row.country !== "string" || typeof row.impact !== "string")
      throw new Error("Invalid calendar entry");
    const tracked = row.country === "USD" && Object.hasOwn(impactRank, row.impact);
    const at =
      typeof row.date === "string" && /(?:Z|[+-]\d\d:\d\d)$/.test(row.date)
        ? Date.parse(row.date)
        : NaN;
    if (!Number.isFinite(at)) {
      if (tracked) throw new Error("Missing release time");
      continue;
    }
    if (calendarWeek(at) !== week) continue;
    current = true;
    if (!tracked) continue;
    if (typeof row.title !== "string" || !row.title.trim())
      throw new Error("Missing release title");
    const id = `${at}-${row.title}`;
    events.set(id, {
      id,
      title: row.title,
      at,
      impact: row.impact,
      forecast: typeof row.forecast === "string" ? row.forecast : "",
      previous: typeof row.previous === "string" ? row.previous : "",
      ...(at <= now && typeof row.actual === "string" && /\d/.test(row.actual)
        ? { actual: row.actual.trim(), actualSource: "Forex Factory" as const }
        : {}),
    });
  }
  if (!current) throw new Error("Current week unavailable");
  return {
    week,
    events: [...events.values()].sort(
      (a, b) => a.at - b.at || impactRank[b.impact] - impactRank[a.impact],
    ),
  };
}

export function featuredRelease(events: MacroEvent[], now: number) {
  // Keep the most recent release visible for five minutes unless another is due sooner.
  const next = events.find((e) => e.at > now);
  const recent = events.filter((e) => e.at <= now && now - e.at < 300_000);
  const latest = recent.at(-1)?.at;
  return next && next.at - now < 300_000 ? next : (recent.find((e) => e.at === latest) ?? next);
}
