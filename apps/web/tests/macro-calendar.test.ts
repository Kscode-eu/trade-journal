import { describe, expect, it } from "vitest";
import { featuredRelease, parseCalendar } from "../src/lib/macro-calendar";
import { guideFor } from "../src/lib/macro-guides";
import { withReportedResults } from "../src/lib/macro-results";

const release = {
  title: "Core CPI m/m",
  country: "USD",
  impact: "High",
  date: "2026-03-10T08:30:00-04:00",
};
const now = Date.parse("2026-03-10T12:30:00Z");

describe("macro news watch", () => {
  it("joins only the released US measure, including a zero reading", () => {
    const calendar = parseCalendar([release, { ...release, title: "Core CPI y/y" }], now);
    const row = {
      country: "US",
      date: new Date(now).toISOString(),
      title: "Core Inflation Rate MoM",
      actual: 0,
      unit: "%",
    };
    const payload = {
      result: [
        row,
        { ...row, country: "CA", actual: 4 },
        { ...row, title: "Core Inflation Rate YoY", actual: null },
      ],
    };
    expect(withReportedResults(calendar, payload, now).events.map((e) => e.actual)).toEqual([
      "0%",
      undefined,
    ]);
    expect(withReportedResults(calendar, payload, now - 1).events[0]?.actual).toBeUndefined();
    expect(
      withReportedResults(calendar, { result: [row, row] }, now).events[0]?.actual,
    ).toBeUndefined();
  });
  it("uses the supplied offset and keeps simultaneous releases, not duplicate rows", () => {
    const rows = [
      release,
      { ...release, title: "CPI y/y" },
      release,
      { ...release, country: "EUR" },
    ];
    const { events } = parseCalendar(rows, now);
    expect(events.map((e) => [e.title, e.at])).toEqual([
      ["Core CPI m/m", now],
      ["CPI y/y", now],
    ]);
    expect(featuredRelease(events, now - 1)).toBe(events[0]);
    expect(featuredRelease(events, now)).toBe(events[0]);
    expect(featuredRelease(events, now + 300_000)).toBeUndefined();
  });

  it("distinguishes a quiet week from missing, outdated, or undated data", () => {
    expect(parseCalendar([{ ...release, impact: "Low" }], now).events[0]?.impact).toBe("Low");
    expect(parseCalendar([{ ...release, impact: "Holiday" }], now).events).toEqual([]);
    for (const rows of [
      [],
      [release, { ...release, date: "TBD" }],
      [{ ...release, date: "2026-03-07T23:59:00-05:00" }],
    ]) {
      expect(() => parseCalendar(rows, now)).toThrow();
    }
  });

  it("distinguishes price releases from activity and rate guidance", () => {
    expect(guideFor("Advance GDP Price Index q/q")?.channel).toBe("prices");
    expect(guideFor("Advance GDP q/q")?.channel).toBe("activity");
    expect(guideFor("FOMC Economic Projections")?.channel).toBe("policy");
    expect(guideFor("Bank Holiday")).toBeUndefined();
  });
});
