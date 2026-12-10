export type Month = {
  date: string;
  gold?: number;
  china?: number;
  chinaGrowth?: number;
  us?: number;
  g4?: number;
  yield2?: number;
  official?: number;
  euro?: number;
  japan?: number;
  cnyPerUsd?: number;
  usdPerEur?: number;
  jpyPerUsd?: number;
};
export type ResearchData = {
  rows: Month[];
  downloaded: string;
  sources: { name: string; url: string; latest: string }[];
};
export const factors = {
  china: "China M2",
  us: "US M2",
  g4: "Four-economy M2 (USD)",
  yield2: "US 2-year yield",
} as const;
export type Factor = keyof typeof factors;
export type View = "levels" | "yoy" | "forward";
export const keys = Object.keys(factors) as Factor[];
export function offset(date: string, n: number) {
  const year = Number(date.slice(0, 4)),
    month = Number(date.slice(5, 7));
  return new Date(Date.UTC(year, month - 1 + n, 1)).toISOString().slice(0, 7);
}
const growth = (a?: number, b?: number) =>
  a != null && b != null && b > 0 ? (a / b - 1) * 100 : null;
export function pearson(pairs: [number, number][]) {
  if (pairs.length < 12) return null;
  const avg = (j: 0 | 1) => pairs.reduce((s, p) => s + p[j], 0) / pairs.length;
  const x = avg(0),
    y = avg(1);
  let xx = 0,
    yy = 0,
    xy = 0;
  for (const [a, b] of pairs) {
    xx += (a - x) ** 2;
    yy += (b - y) ** 2;
    xy += (a - x) * (b - y);
  }
  return xx && yy ? Math.max(-1, Math.min(1, xy / Math.sqrt(xx * yy))) : null;
}
export function analyze(rows: Month[], from: string, to: string, view: View, horizon: number) {
  const lookup = new Map(rows.map((r) => [r.date, r]));
  const points = rows.flatMap((out) => {
    if (out.date < from || out.date > to || !out.gold) return [];
    const sig = lookup.get(offset(out.date, view === "levels" ? 0 : -horizon));
    if (!sig) return [];
    const prev = lookup.get(offset(sig.date, -12));
    const target =
      view === "levels"
        ? out.gold
        : growth(out.gold, view === "forward" ? sig.gold : lookup.get(offset(out.date, -12))?.gold);
    if (target == null) return [];
    const values: Record<Factor, number> = { china: 0, us: 0, g4: 0, yield2: 0 };
    for (const k of keys) {
      const v =
        view === "levels"
          ? sig[k]
          : k === "china"
            ? sig.chinaGrowth
            : k === "yield2"
              ? sig.yield2 != null && prev?.yield2 != null
                ? sig.yield2 - prev.yield2
                : null
              : growth(sig[k], prev?.[k]);
      if (v == null || !Number.isFinite(v)) return []; // Rank on identical dates.
      values[k] = v;
    }
    return [{ date: out.date, signalDate: sig.date, gold: target, ...values }];
  });
  const rank = keys
    .map((key) => ({ key, r: pearson(points.map((p) => [p[key], p.gold])) }))
    .sort((a, b) => (b.r ?? -2) - (a.r ?? -2));
  return { points, rank };
}
export const signed = (r: number | null) =>
  r == null ? "—" : `${r >= 0 ? "+" : ""}${r.toFixed(3)}`;
