import { handler, ok, requireValue } from "@/server/api";
import { massiveRead, nextCursor, parseContracts, validDate } from "@/server/massive-options";
export const GET = handler(async (request: Request) => {
  const input = new URL(request.url).searchParams;
  const symbol = (input.get("symbol") ?? "").toUpperCase();
  const expiration = input.get("expiration");
  const cursor = input.get("cursor");
  requireValue(/^[A-Z][A-Z0-9.-]{0,15}$/.test(symbol), "Enter a valid underlying symbol.");
  requireValue(validDate(expiration), "Choose an expiration date.");
  requireValue(
    !cursor || (cursor.length <= 4096 && /^[A-Za-z0-9_+=/.-]+$/.test(cursor)),
    "Invalid page cursor.",
  );
  const query = cursor
    ? new URLSearchParams({ cursor })
    : new URLSearchParams({
        underlying_ticker: symbol,
        expiration_date: expiration,
        expired: "false",
        limit: "100",
        sort: "strike_price",
        order: "asc",
      });
  const data = await massiveRead(`/v3/reference/options/contracts?${query}`);
  // Recheck scope on every page, including opaque provider cursors.
  const contracts = parseContracts(data).filter(
    (c) => c.underlying === symbol && c.expiration === expiration,
  );
  return ok({
    contracts,
    cursor: nextCursor(data.next_url),
    source: "Massive reference data",
    fetchedAt: new Date().toISOString(),
  });
});
