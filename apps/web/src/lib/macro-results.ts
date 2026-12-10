import type { MacroCalendar } from "./macro-calendar";

const aliases: Record<string, string> = {
  "Federal Funds Rate": "Interest Rate",
  "CPI m/m": "Inflation Rate MoM",
  "CPI y/y": "Inflation Rate YoY",
  "Core CPI m/m": "Core Inflation Rate MoM",
  "Core CPI y/y": "Core Inflation Rate YoY",
  "Non-Farm Employment Change": "Non Farm Payrolls",
  "Unemployment Claims": "Initial Jobless Claims",
  "Core Retail Sales m/m": "Retail Sales Ex Autos MoM",
  "Core Durable Goods Orders m/m": "Durable Goods Orders Ex Transp MoM",
  "Advance GDP q/q": "GDP Growth Rate QoQ Adv",
  "Prelim GDP q/q": "GDP Growth Rate QoQ 2nd Est",
  "Final GDP q/q": "GDP Growth Rate QoQ 3rd Est",
  "Consumer Credit m/m": "Consumer Credit Change",
  "Trade Balance": "Balance of Trade",
  "NFIB Small Business Index": "NFIB Business Optimism Index",
  "Crude Oil Inventories": "EIA Crude Oil Stocks Change",
  "Natural Gas Storage": "EIA Natural Gas Stocks Change",
};
const name = (s: string) =>
  s.toLowerCase().replaceAll("m/m", "mom").replaceAll("y/y", "yoy").replaceAll("q/q", "qoq");

export function withReportedResults(
  calendar: MacroCalendar,
  payload: unknown,
  now: number,
): MacroCalendar {
  if (
    !payload ||
    typeof payload !== "object" ||
    !("result" in payload) ||
    !Array.isArray(payload.result)
  )
    return calendar;
  const readings = new Map<string, string | null>();
  for (const r of payload.result) {
    if (
      r?.country !== "US" ||
      typeof r.title !== "string" ||
      typeof r.date !== "string" ||
      !Number.isFinite(r.actual)
    )
      continue;
    const key = `${Date.parse(r.date)}:${name(r.title)}`;
    // Multiple records can share a timestamp and title (e.g. revisions). Don't guess.
    const suffix = `${r.scale ?? ""}${r.unit === "%" ? "%" : r.unit ? ` ${r.unit}` : ""}`;
    readings.set(key, readings.has(key) ? null : `${r.actual}${suffix}`);
  }
  return {
    ...calendar,
    events: calendar.events.map((event) => {
      if (event.actual || event.at > now) return event;
      const actual = readings.get(`${event.at}:${name(aliases[event.title] ?? event.title)}`);
      return actual ? { ...event, actual, actualSource: "TradingView" } : event;
    }),
  };
}
