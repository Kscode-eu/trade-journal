import { describe, expect, it } from "vitest";
import {
  entryDebit,
  expirationMetrics,
  isOptionPlan,
  optionValue,
  pnl,
  positionGreeks,
  type OptionPlan,
} from "../src/lib/options-engine";
import { OPTION_STRATEGIES, strategyPlan } from "../src/lib/options-strategies";
const plan = (id: string, premiums: number[], fees = 0): OptionPlan => {
  const p = strategyPlan(id);
  return { ...p, fees, legs: p.legs.map((l, i) => ({ ...l, premium: premiums[i]! })) };
};
describe("options expiration accounting", () => {
  it("accounts for debit, costs and exact vertical break-even", () => {
    const p = plan("bull-call", [7, 3], 4);
    expect(entryDebit(p)).toBe(400);
    expect(pnl(p, 100)).toBe(-404);
    expect(pnl(p, 110)).toBe(596);
    expect(expirationMetrics(p)).toMatchObject({
      maxProfit: 596,
      maxLoss: 404,
      breakevens: [104.04],
    });
  });
  it("calculates credit-spread and iron-condor losses on both tails", () => {
    expect(expirationMetrics(plan("bull-put", [3, 1]))).toMatchObject({
      maxProfit: 200,
      maxLoss: 300,
      breakevens: [93],
    });
    const p = plan("iron-condor", [1, 3, 3, 1]);
    expect(expirationMetrics(p)).toMatchObject({
      maxProfit: 400,
      maxLoss: 100,
      breakevens: [91, 109],
    });
    expect(pnl(p, 0)).toBe(-100);
    expect(pnl(p, 10000)).toBe(-100);
  });
  it("distinguishes unlimited upside and downside from finite chart bounds", () => {
    expect(expirationMetrics(plan("long-call", [5]))).toMatchObject({
      maxProfit: Infinity,
      maxLoss: 500,
      breakevens: [105],
    });
    expect(expirationMetrics(plan("short-strangle", [2, 2]))).toMatchObject({
      maxProfit: 400,
      maxLoss: Infinity,
      breakevens: [91, 109],
    });
    expect(expirationMetrics(plan("long-put", [5]))).toMatchObject({
      maxProfit: 9500,
      maxLoss: 500,
      breakevens: [95],
    });
  });
  it("treats stock quantities as shares, preserving a covered call's finite loss", () => {
    const p = plan("covered-call", [100, 2]);
    expect(expirationMetrics(p)).toMatchObject({ maxProfit: 700, maxLoss: 9800, breakevens: [98] });
    p.legs[0]!.quantity = 99;
    expect(expirationMetrics(p).maxLoss).toBe(Infinity);
  });
  it("scales contracts and custom multipliers exactly once", () => {
    const p = plan("long-call", [5]);
    p.multiplier = 10;
    p.legs[0]!.quantity = 3;
    expect(pnl(p, 110)).toBe(150);
    expect(expirationMetrics(p).maxLoss).toBe(150);
  });
  it("finds multiple roots and butterfly peak at the strike, not a sampled grid", () => {
    const p = plan("butterfly", [12, 5, 1]);
    expect(expirationMetrics(p)).toMatchObject({
      maxProfit: 700,
      maxLoss: 300,
      breakevens: [93, 107],
    });
  });
  it("reports zero-value intervals for fully offsetting positions", () => {
    const p = plan("long-call", [5]);
    p.legs.push({ ...p.legs[0]!, id: "offset", side: "sell" });
    expect(pnl(p, 200)).toBe(0);
    expect(expirationMetrics(p)).toMatchObject({
      maxProfit: 0,
      maxLoss: 0,
      zeroRanges: [
        [0, 100],
        [100, null],
      ],
    });
  });
});
describe("Black–Scholes estimates", () => {
  it("matches the standard one-year reference and put-call parity", () => {
    const call = optionValue("call", 100, 100, 365, 20, 5);
    const put = optionValue("put", 100, 100, 365, 20, 5);
    expect(call).toBeCloseTo(10.4506, 3);
    expect(put).toBeCloseTo(5.5735, 3);
    expect(call - put).toBeCloseTo(100 - 100 * Math.exp(-0.05), 6);
  });
  it("includes dividend yield in parity", () => {
    expect(
      optionValue("call", 100, 95, 180, 30, 4, 2) - optionValue("put", 100, 95, 180, 30, 4, 2),
    ).toBeCloseTo(100 * Math.exp((-0.02 * 180) / 365) - 95 * Math.exp((-0.04 * 180) / 365), 6);
  });
  it("handles expiration, zero price and zero volatility without NaN", () => {
    expect(optionValue("put", 0, 100, 0, 0)).toBe(100);
    expect(optionValue("call", 110, 100, 0, 40)).toBe(10);
    expect(optionValue("call", 100, 100, 365, 0, 5)).toBeCloseTo(100 - 100 * Math.exp(-0.05), 8);
    expect(optionValue("put", 0, 100, 365, 30, 5)).toBeCloseTo(100 * Math.exp(-0.05), 8);
  });
  it("has sensible long-option sensitivities and opposite short sensitivities", () => {
    const p = plan("long-call", [5]);
    const g = positionGreeks(p, 100, 30, 30);
    expect(g.delta).toBeGreaterThan(0);
    expect(g.delta).toBeLessThan(100);
    expect(g.gamma).toBeGreaterThan(0);
    expect(g.theta).toBeLessThan(0);
    expect(g.vega).toBeGreaterThan(0);
    p.legs[0]!.side = "sell";
    const short = positionGreeks(p, 100, 30, 30);
    expect(short.delta).toBeCloseTo(-g.delta, 8);
    expect(short.vega).toBeCloseTo(-g.vega, 8);
  });
});
it.each(OPTION_STRATEGIES.map((s) => s.id))("validates and calculates every template: %s", (id) => {
  const p = strategyPlan(id);
  expect(isOptionPlan(p)).toBe(true);
  for (const price of [0, 50, 100, 150, 1000])
    expect(Number.isFinite(pnl(p, price, 30))).toBe(true);
  const m = expirationMetrics(p);
  for (const b of m.breakevens) expect(pnl(p, b)).toBeCloseTo(0, 3);
});
it.each([NaN, Infinity, -1, 1.5, 0])("rejects invalid option quantities: %s", (q) => {
  const p = strategyPlan();
  p.legs[0]!.quantity = q;
  expect(isOptionPlan(p)).toBe(false);
});
it("rejects malformed imports, duplicate IDs and invalid quote metadata", () => {
  expect(isOptionPlan(null)).toBe(false);
  expect(isOptionPlan({})).toBe(false);
  const p = strategyPlan();
  p.legs[1]!.id = p.legs[0]!.id;
  expect(isOptionPlan(p)).toBe(false);
  expect(isOptionPlan({ ...strategyPlan(), legs: [] })).toBe(false);
  expect(isOptionPlan({ ...strategyPlan(), iv: 501 })).toBe(false);
});
