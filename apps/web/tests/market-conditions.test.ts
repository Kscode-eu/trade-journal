import { describe, expect, it } from "vitest";
import { halfHour, marketConditions } from "../src/lib/market-conditions";
import { dayMs } from "../src/lib/macro-history";

const now = Date.parse("2026-03-19T13:00Z");
const closes = (move: (i: number) => number) =>
  Array.from({ length: 11 }, (_, i) => ({
    date: new Date(now - (11 - i) * dayMs).toISOString().slice(0, 10),
    value: move(i),
  }));
const chop = closes((i) => (i % 2 ? 110 : 100));
const rally = closes((i) => 100 + i);
const fall = closes((i) => 100 - i);

describe("market conditions", () => {
  it("distinguishes a volatile round trip from a quiet directional move", () => {
    const { markets } = marketConditions({ gold: chop, btc: fall, tech: rally }, "daily", now);
    expect(markets.gold?.regime).toBe("Sideways");
    expect(markets.btc?.regime).toBe("Downtrend");
    expect(markets.tech?.regime).toBe("Uptrend");
    expect(markets.gold!.volatility).toBeGreaterThan(markets.tech!.volatility);
    expect(marketConditions({ gold: closes(() => 100) }, "daily", now).markets.gold).toMatchObject({
      regime: "Sideways",
      volatility: 0,
    });
  });
  it("uses the actual VIX close and requires both components from the same session", () => {
    const fear = (value: number, date: string) =>
      marketConditions({ tech: fall, vix: [{ date, value }] }, "daily", now).fear;
    expect(fear(32, "2026-03-18")).toBe(100);
    expect(fear(12, "2026-03-18")).toBe(50);
    expect(fear(32, "2026-03-17")).toBeNull();
    expect(marketConditions({ tech: fall }, "daily", now).fear).toBeNull();
  });
  it("ignores the unfinished UTC day and withholds incomplete or stale readings", () => {
    const today = { date: "2026-03-19", value: 1 };
    expect(
      marketConditions({ tech: [...rally, today], btc: chop.slice(1) }, "daily", now).markets,
    ).toMatchObject({ tech: { regime: "Uptrend", asOf: "2026-03-18" }, btc: null });
    expect(marketConditions({ gold: chop }, "daily", now + 5 * dayMs).markets.gold).toBeNull();
    expect(
      marketConditions(
        { gold: chop.map((p, i) => (i === 4 ? { ...p, value: NaN } : p)) },
        "daily",
        now,
      ).markets.gold,
    ).toBeNull();
  });
  it("does not bridge a missing intraday bar or reissue a closed session's warning", () => {
    const bars = chop
      .slice(-7)
      .map((p, i) => ({ ...p, date: new Date(now - (6 - i) * halfHour).toISOString() }));
    const markets = marketConditions(
      {
        gold: bars,
        tech: bars.filter((_, i) => i !== 2),
        btc: [{ date: new Date(now - dayMs).toISOString(), value: 100 }, ...bars.slice(1)],
      },
      "intraday",
      now,
    ).markets;
    expect(markets.gold?.regime).toBe("Sideways");
    expect(markets.btc).toBeNull();
    expect(markets.tech).toBeNull();
    expect(
      marketConditions({ gold: bars }, "intraday", now + 2 * halfHour).markets.gold,
    ).toBeNull();
  });
});
