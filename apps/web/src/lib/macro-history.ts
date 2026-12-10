export interface Observation {
  date: string;
  value: number;
}
export const series = {
  DFEDTARU: ["Fed funds target · upper bound", "%"],
  CPIAUCSL: ["Consumer prices · monthly change", "%"],
  CPILFESL: ["Core consumer prices · monthly change", "%"],
  CPIAUCNS: ["Consumer prices · annual change", "%"],
  CPILFENS: ["Core consumer prices · annual change", "%"],
  WPSFD4: ["Producer prices · final demand, monthly change", "%"],
  PCEPI: ["PCE prices · monthly change", "%"],
  PCEPILFE: ["Core PCE prices · monthly change", "%"],
  UNRATE: ["Unemployment rate", "%"],
  PAYEMS: ["Nonfarm payrolls · monthly change", "K"],
  ICSA: ["Initial jobless claims", "K"],
  JTSJOL: ["Job openings", "M"],
  A191RL1Q225SBEA: ["Real GDP growth · quarterly, annualized", "%"],
} as const;
export type SeriesId = keyof typeof series;

export function indicatorSeries(title: string): SeriesId | undefined {
  if (/fomc|federal funds rate|fed chair|fed press conferences/i.test(title)) return "DFEDTARU";
  if (/\bcpi\b/i.test(title)) {
    if (/y\/y/i.test(title)) return /core/i.test(title) ? "CPILFENS" : "CPIAUCNS";
    return /core/i.test(title) ? "CPILFESL" : "CPIAUCSL";
  }
  if (/\bppi\b/i.test(title) && !/core|y\/y/i.test(title)) return "WPSFD4";
  if (/\bpce\b/i.test(title) && !/y\/y/i.test(title))
    return /core/i.test(title) ? "PCEPILFE" : "PCEPI";
  if (/unemployment rate/i.test(title)) return "UNRATE";
  if (/non-?farm (payroll|employment)/i.test(title) && !/adp/i.test(title)) return "PAYEMS";
  if (/jobless claims|unemployment claims/i.test(title)) return "ICSA";
  if (/jolts|job openings/i.test(title)) return "JTSJOL";
  if (/\bgdp\b/i.test(title) && !/price/i.test(title)) return "A191RL1Q225SBEA";
}

export function fredHistory(id: SeriesId, csv: string): Observation[] {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (header !== `observation_date,${id}`) throw Error("Unexpected FRED series");
  const levels = new Map<string, number>();
  const points: Observation[] = [];
  for (const line of lines) {
    const [date, text] = line.split(",");
    if (!date || !/^\d{4}-\d\d-\d\d$/.test(date) || !text || !Number.isFinite(Number(text)))
      continue;
    const value = Number(text);
    levels.set(date, value);
    if (
      [
        "CPIAUCSL",
        "CPILFESL",
        "CPIAUCNS",
        "CPILFENS",
        "WPSFD4",
        "PCEPI",
        "PCEPILFE",
        "PAYEMS",
      ].includes(id)
    ) {
      const prior = new Date(`${date}T00:00:00Z`);
      prior.setUTCMonth(prior.getUTCMonth() - (id === "CPIAUCNS" || id === "CPILFENS" ? 12 : 1));
      const previous = levels.get(prior.toISOString().slice(0, 10));
      if (previous)
        points.push({
          date,
          value: id === "PAYEMS" ? value - previous : 100 * (value / previous - 1),
        });
    } else points.push({ date, value: id === "ICSA" || id === "JTSJOL" ? value / 1000 : value });
  }
  if (!points.length) throw Error("No usable history");
  return points;
}

export const marketNames = { gold: "Gold · GLD", btc: "Bitcoin", tech: "Nasdaq-100" } as const;
export type MarketKey = keyof typeof marketNames;
export type MarketHistory = Partial<Record<MarketKey, Observation[]>>;
export type PlotRow = { date: string } & Partial<Record<MarketKey | "value", number>>;
export const dayMs = 86_400_000;

export function marketWindow(history: MarketHistory, day: string) {
  const anchor = Date.parse(day);
  const rows = new Map<string, PlotRow>();
  for (let i = -7; i <= 7; i++) {
    const date = new Date(anchor + i * dayMs).toISOString().slice(0, 10);
    rows.set(date, { date });
  }
  for (const key of Object.keys(marketNames) as MarketKey[]) {
    const points = history[key] ?? [];
    const base = points.filter((p) => p.date < day && rows.has(p.date)).at(-1);
    if (!base) continue;
    for (const p of points) {
      const row = rows.get(p.date);
      if (row) row[key] = 100 * (p.value / base.value - 1);
    }
  }
  return [...rows.values()];
}

export function expectedChange(previous: string, forecast: string, rate: boolean) {
  const parse = (s: string) => /^([+-]?\d+(?:\.\d+)?)([%KMB]?)$/i.exec(s.trim());
  const p = parse(previous),
    f = parse(forecast);
  if (!p || !f || f[2] !== p[2]) return null;
  const pct = f[2] === "%";
  const difference = Number(((Number(f[1]) - Number(p[1])) * (rate && pct ? 100 : 1)).toFixed(3));
  return `${difference > 0 ? "+" : ""}${difference}${pct ? (rate ? " bp" : " pp") : f[2]}`;
}
