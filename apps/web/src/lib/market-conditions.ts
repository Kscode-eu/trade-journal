import { dayMs, type MarketKey, type Observation } from "./macro-history";

export const instruments = { gold: "GLD", tech: "^NDX", btc: "BTC-USD", vix: "^VIX" } as const;
export const assets = ["gold", "tech", "btc"] as const;
export type Period = "daily" | "intraday";
export const halfHour = 30 * 60_000;
export const periodLabel = { daily: "10 sessions", intraday: "3 hours" };
type History = Partial<Record<keyof typeof instruments, Observation[]>>;

/** Daily dates name the session; intraday timestamps name the completed bar's end. */
export function marketConditions(history: History, period: Period, now: number) {
  const daily = period === "daily";
  const count = daily ? 10 : 6;
  const today = new Date(now).toISOString().slice(0, 10);
  const completed = (key: keyof History) =>
    (history[key] ?? []).filter((p) => (daily ? p.date < today : Date.parse(p.date) <= now));
  const fresh = (date: string, key: keyof History) =>
    daily
      ? Date.parse(today) - Date.parse(date) <= dayMs * (key === "btc" ? 1 : 4)
      : now - Date.parse(date) < 2 * halfHour;

  function read(key: MarketKey) {
    const points = completed(key).slice(-count - 1);
    const last = points.at(-1);
    if (!last || !fresh(last.date, key) || points.length !== count + 1) return null;
    const moves: number[] = [];
    for (const [i, p] of points.entries()) {
      if (!Number.isFinite(p.value) || p.value <= 0) return null;
      if (!i) continue;
      const prev = points[i - 1]!;
      const gap = Date.parse(p.date) - Date.parse(prev.date);
      if (daily ? !(gap > 0 && gap <= (key === "btc" ? 1 : 4) * dayMs) : gap !== halfHour)
        return null;
      moves.push(100 * Math.log(p.value / prev.value));
    }
    const net = moves.reduce((sum, r) => sum + r, 0);
    const path = moves.reduce((sum, r) => sum + Math.abs(r), 0);
    const efficiency = path ? net / path : 0;
    const regime =
      Math.abs(efficiency) < 0.35 ? "Sideways" : efficiency > 0 ? "Uptrend" : "Downtrend";
    const variance = moves.reduce((sum, r) => sum + (r - net / count) ** 2, 0) / (count - 1);
    return { regime, efficiency, volatility: Math.sqrt(variance), asOf: last.date };
  }
  const markets = { gold: read("gold"), tech: read("tech"), btc: read("btc") };
  const latest = daily ? completed("vix").at(-1) : undefined;
  const vix =
    latest && fresh(latest.date, "vix") && Number.isFinite(latest.value) && latest.value > 0
      ? latest
      : null;
  // Blend only matching US sessions: a missing VIX is not zero fear.
  const fear =
    vix && markets.tech?.asOf === vix.date
      ? Math.round(
          50 * Math.min(1, Math.max(0, (vix.value - 12) / 20)) + 25 * (1 - markets.tech.efficiency),
        )
      : null;
  return { markets, vix, fear };
}
export type MarketConditions = ReturnType<typeof marketConditions>;
