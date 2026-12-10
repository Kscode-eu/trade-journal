import {
  dayMs,
  fredHistory,
  series,
  type MarketKey,
  type Observation,
  type SeriesId,
} from "@/lib/macro-history";
import { bad, handler, ok, requireValue } from "@/server/api";

async function download(url: string) {
  const response = await fetch(url, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
    headers: { "User-Agent": "Mozilla/5.0 (Trade Journal)" },
  });
  if (!response.ok) throw Error("Provider unavailable");
  return response;
}

export const GET = handler(async (request: Request) => {
  const id = new URL(request.url).searchParams.get("series") ?? "";
  requireValue(id === "markets" || Object.hasOwn(series, id), "Unknown history series.");
  if (id === "markets") {
    const symbols = { gold: "GLD", btc: "BTC-USD", tech: "^NDX" };
    const today = new Date().toISOString().slice(0, 10);
    const results = await Promise.allSettled(
      (Object.keys(symbols) as MarketKey[]).map(async (key) => {
        const res = await download(
          `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbols[key])}?range=1mo&interval=1d`,
        );
        const data = (await res.json()).chart.result[0];
        if (data.meta.symbol !== symbols[key]) throw Error("Wrong symbol");
        const prices = data.indicators.quote[0].close;
        const points: Observation[] = [];
        for (const [i, stamp] of data.timestamp.entries()) {
          const date = new Date(stamp * 1000).toISOString().slice(0, 10);
          if (date < today && Number.isFinite(prices[i]) && prices[i] > 0)
            points.push({ date, value: prices[i] });
        }
        if (!points.length) throw Error("No closing prices");
        return [key, points] as const;
      }),
    );
    const valid = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    return valid.length
      ? ok(Object.fromEntries(valid))
      : bad("Market prices are unavailable.", 503);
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
