import { handler, ok, requireValue } from "@/server/api";
import { massiveRead } from "@/server/massive-options";
export const GET = handler(async (request: Request) => {
  const ticker = new URL(request.url).searchParams.get("ticker") ?? "";
  requireValue(/^O:[A-Z0-9.]{1,16}\d{6}[CP]\d{8}$/.test(ticker), "Choose a valid option contract.");
  const data = await massiveRead(
    `/v2/aggs/ticker/${encodeURIComponent(ticker)}/prev?adjusted=false`,
  );
  const rows = Array.isArray(data.results) ? data.results : [];
  const bar = rows.at(-1);
  requireValue(
    bar &&
      Number.isFinite(bar.c) &&
      bar.c >= 0 &&
      Number.isFinite(bar.t) &&
      bar.t > 0 &&
      bar.t <= Date.now(),
    "No previous-session close is available for this contract. Enter a premium manually.",
  );
  return ok({
    ticker,
    close: bar.c,
    timestamp: new Date(bar.t).toISOString(),
    source: "Massive · previous-session close",
    live: false,
  });
});
