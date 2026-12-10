import { parseCalendar } from "@/lib/macro-calendar";
import { bad, handler, ok } from "@/server/api";

export const GET = handler(async () => {
  try {
    const response = await fetch("https://nfs.faireconomy.media/ff_calendar_thisweek.json", {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Calendar request failed");
    return ok(parseCalendar(await response.json(), Date.now()));
  } catch {
    return bad("This week’s schedule could not be verified.", 503);
  }
});
