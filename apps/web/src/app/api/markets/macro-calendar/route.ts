import { parseCalendar } from "@/lib/macro-calendar";
import { withReportedResults } from "@/lib/macro-results";
import { bad, handler, ok } from "@/server/api";

export const GET = handler(async () => {
  try {
    const response = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Calendar request failed");
    const now = Date.now();
    const calendar = parseCalendar(await response.json(), now);
    try {
      const start = Date.parse(calendar.week);
      const query = new URLSearchParams({
        countries: "US",
        from: new Date(start).toISOString(),
        to: new Date(start + 8 * 86400000).toISOString(),
      });
      const results = await fetch(`https://economic-calendar.tradingview.com/events?${query}`, {
        headers: { Origin: "https://www.tradingview.com" },
        next: { revalidate: 60 },
        signal: AbortSignal.timeout(6000),
      });
      if (results.ok) return ok(withReportedResults(calendar, await results.json(), now));
    } catch {
      // The weekly schedule remains useful when the results feed is unavailable.
    }
    return ok(calendar);
  } catch {
    return bad("This week’s schedule could not be verified.", 503);
  }
});
