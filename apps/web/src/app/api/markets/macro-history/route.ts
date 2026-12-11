import { dayMs, fredHistory, series, type Observation, type SeriesId } from "@/lib/macro-history";
import { bad, handler, ok, requireValue } from "@/server/api";
import { assets, halfHour, instruments, marketConditions } from "@/lib/market-conditions";

async function download(url: string, revalidate = 3600) {
  const response = await fetch(url, {
    next: { revalidate },
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "Mozilla/5.0 (Trade Journal)" },
  });
  if (!response.ok) throw Error("Provider unavailable");
  return response;
}

export const GET = handler(async (request: Request) => {
  const id = new URL(request.url).searchParams.get("series") ?? "";
  const intraday = id === "intraday";
  const conditions = intraday || id === "daily";
  requireValue(
    conditions || id === "markets" || Object.hasOwn(series, id),
    "Unknown history series.",
  );
  if (conditions || id === "markets") {
    const keys = id === "daily" ? [...assets, "vix" as const] : assets;
    const now = Date.now();
    const today = new Date(now).toISOString().slice(0, 10);
    const interval = intraday ? "30m" : "1d";
    const results = await Promise.allSettled(
      keys.map(async (key) => {
        const symbol = instruments[key];
        const res = await download(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${intraday ? "5d" : "1mo"}&interval=${interval}`,
          intraday ? 60 : 3600,
        );
        const data = (await res.json()).chart.result[0];
        if (data.meta.symbol !== symbol || data.meta.dataGranularity !== interval)
          throw Error("Unexpected series");
        const prices = data.indicators.quote[0].close;
        const points: Observation[] = [];
        for (const [i, stamp] of data.timestamp.entries()) {
          const start = stamp * 1000;
          if (
            !Number.isFinite(start) ||
            (intraday && (start % halfHour !== 0 || start + halfHour > now))
          )
            continue;
          // A cached response from before the boundary may still contain the forming bar.
          if (
            conditions &&
            (intraday || key === "btc") &&
            start + (intraday ? halfHour : dayMs) > data.meta.regularMarketTime * 1000
          )
            continue;
          const date = intraday
            ? new Date(start + halfHour).toISOString()
            : new Date(start).toISOString().slice(0, 10);
          if (!intraday && date >= today) continue;
          if (conditions || (Number.isFinite(prices[i]) && prices[i] > 0))
            points.push({ date, value: prices[i] ?? NaN });
        }
        if (!points.length) throw Error("No closing prices");
        return [key, points] as const;
      }),
    );
    const valid = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (!valid.length) return bad("Market prices are unavailable.", 503);
    const history = Object.fromEntries(valid);
    return ok(
      conditions ? marketConditions(history, intraday ? "intraday" : "daily", now) : history,
    );
  }
  try {
    const start = new Date(Date.now() - 3.1 * 366 * dayMs).toISOString().slice(0, 10);
    const res = await download(
      `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${start}`,
    );
    return ok(fredHistory(id as SeriesId, await res.text()));
  } catch {
    return bad("Indicator history is unavailable from FRED.", 503);
  }
});
