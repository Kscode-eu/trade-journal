import { expect, it } from "vitest";
import {
  expectedChange,
  fredHistory,
  indicatorSeries,
  marketWindow,
} from "../src/lib/macro-history";

it("compares compatible readings and expresses a policy change in basis points", () => {
  expect(expectedChange("4.00%", "4.25%", true)).toBe("+25 bp");
  expect(expectedChange("0.3%", "0.2%", false)).toBe("-0.1 pp");
  expect(expectedChange("", "4.25%", true)).toBeNull();
  expect(expectedChange("1M", "900K", false)).toBeNull();
});

it("uses the matching reference period for inflation, without bridging a missing month", () => {
  expect(indicatorSeries("Core CPI y/y")).toBe("CPILFENS");
  expect(
    fredHistory(
      "CPIAUCSL",
      "observation_date,CPIAUCSL\n2026-01-01,100\n2026-02-01,101\n2026-03-01,.\n2026-04-01,103",
    ),
  ).toHaveLength(1);
  const [point] = fredHistory(
    "CPILFENS",
    "observation_date,CPILFENS\n2025-11-01,100\n2026-10-01,160\n2026-11-01,105",
  );
  expect(point?.value).toBeCloseTo(5);
});

it("anchors each market to the last close before the release, leaving absent days empty", () => {
  const rows = marketWindow(
    {
      gold: [
        { date: "2026-12-04", value: 100 },
        { date: "2026-12-07", value: 110 },
      ],
      btc: [
        { date: "2026-12-06", value: 200 },
        { date: "2026-12-07", value: 190 },
      ],
    },
    "2026-12-07",
  );
  expect(rows.find((p) => p.date === "2026-12-07")?.gold).toBeCloseTo(10);
  expect(rows.find((p) => p.date === "2026-12-07")?.btc).toBeCloseTo(-5);
  expect(rows.find((p) => p.date === "2026-12-06")?.gold).toBeUndefined();
});
