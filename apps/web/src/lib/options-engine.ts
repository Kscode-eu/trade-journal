/** Single-expiry, vanilla options on one non-negative underlying. USD per share. */
export type OptionKind = "call" | "put" | "stock";
export interface OptionLeg {
  id: string;
  kind: OptionKind;
  side: "buy" | "sell";
  quantity: number; // contracts for options, shares for stock
  strike: number;
  premium: number; // per share; acquisition price for stock
  quote?: { ticker: string; timestamp: string; expiration: string }; // Massive historical close
}
export interface OptionPlan {
  name: string;
  symbol: string;
  spot: number;
  days: number;
  iv: number; // annualized percentage
  rate: number; // annualized percentage
  dividend: number; // continuous yield percentage
  multiplier: number;
  fees: number; // total estimated entry + exit fees for the whole position
  legs: OptionLeg[];
  notes: string;
}
const finite = (v: unknown, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
export function isOptionPlan(value: unknown): value is OptionPlan {
  if (!value || typeof value !== "object") return false;
  const p = value as OptionPlan;
  return (
    typeof p.name === "string" &&
    p.name.length <= 120 &&
    typeof p.symbol === "string" &&
    p.symbol.length <= 24 &&
    typeof p.notes === "string" &&
    p.notes.length <= 6000 &&
    finite(p.spot, 0.01, 1e7) &&
    finite(p.days, 0, 3650) &&
    finite(p.iv, 0, 500) &&
    finite(p.rate, -20, 100) &&
    finite(p.dividend, 0, 100) &&
    finite(p.multiplier, 1, 10000) &&
    Number.isInteger(p.multiplier) &&
    finite(p.fees, 0, 1e8) &&
    Array.isArray(p.legs) &&
    p.legs.length > 0 &&
    p.legs.length <= 12 &&
    p.legs.every(
      (l) =>
        l &&
        typeof l.id === "string" &&
        l.id.length <= 80 &&
        ["call", "put", "stock"].includes(l.kind) &&
        ["buy", "sell"].includes(l.side) &&
        finite(l.quantity, 1, 1e6) &&
        Number.isInteger(l.quantity) &&
        finite(l.strike, 0.01, 1e7) &&
        finite(l.premium, 0, 1e7) &&
        (l.quote === undefined ||
          (l.quote &&
            typeof l.quote.ticker === "string" &&
            /^O:[A-Z0-9.]+$/.test(l.quote.ticker) &&
            l.quote.ticker.length <= 80 &&
            typeof l.quote.timestamp === "string" &&
            l.quote.timestamp.length <= 40 &&
            Number.isFinite(Date.parse(l.quote.timestamp)) &&
            typeof l.quote.expiration === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(l.quote.expiration) &&
            Number.isFinite(Date.parse(l.quote.expiration)) &&
            new Date(l.quote.expiration).toISOString().slice(0, 10) === l.quote.expiration &&
            l.kind !== "stock")),
    ) &&
    new Set(p.legs.map((l) => l.id)).size === p.legs.length &&
    new Set(p.legs.flatMap((l) => (l.quote ? [l.quote.expiration] : []))).size <= 1
  );
}
export const units = (p: OptionPlan, l: OptionLeg) =>
  l.quantity * (l.kind === "stock" ? 1 : p.multiplier) * (l.side === "buy" ? 1 : -1);
export const intrinsic = (kind: OptionKind, price: number, strike: number) =>
  kind === "stock" ? price : Math.max(0, kind === "call" ? price - strike : strike - price);
// Abramowitz–Stegun normal CDF approximation (absolute error < 8e-8).
function cdf(x: number) {
  const a = Math.abs(x),
    t = 1 / (1 + 0.2316419 * a);
  const tail =
    (Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}
/** European Black–Scholes approximation; not an American exercise/assignment model. */
export function optionValue(
  kind: OptionKind,
  spot: number,
  strike: number,
  days: number,
  iv: number,
  rate = 0,
  dividend = 0,
): number {
  if (kind === "stock") return spot;
  if (days <= 0) return intrinsic(kind, spot, strike);
  const t = days / 365,
    r = rate / 100,
    q = dividend / 100,
    sigma = iv / 100;
  const discountedStock = spot * Math.exp(-q * t),
    discountedStrike = strike * Math.exp(-r * t);
  if (spot <= 0) return kind === "put" ? discountedStrike : 0;
  if (sigma <= 0)
    return Math.max(
      0,
      kind === "call" ? discountedStock - discountedStrike : discountedStrike - discountedStock,
    );
  const d1 = (Math.log(spot / strike) + (r - q + (sigma * sigma) / 2) * t) / (sigma * Math.sqrt(t));
  const d2 = d1 - sigma * Math.sqrt(t);
  return Math.max(
    0,
    kind === "call"
      ? discountedStock * cdf(d1) - discountedStrike * cdf(d2)
      : discountedStrike * cdf(-d2) - discountedStock * cdf(-d1),
  );
}
export const entryDebit = (p: OptionPlan) =>
  p.legs.reduce((s, l) => s + units(p, l) * l.premium, 0);
export function pnl(p: OptionPlan, price: number, daysRemaining = 0, iv = p.iv) {
  return p.legs.reduce(
    (sum, l) =>
      sum +
      units(p, l) *
        (optionValue(l.kind, price, l.strike, daysRemaining, iv, p.rate, p.dividend) - l.premium),
    -p.fees,
  );
}
/** Exact piecewise-linear extrema and roots across S >= 0, not chart-sampled limits. */
export function expirationMetrics(p: OptionPlan) {
  const points = [
    ...new Set([0, ...p.legs.filter((l) => l.kind !== "stock").map((l) => l.strike)]),
  ].sort((a, b) => a - b);
  const values = points.map((s) => pnl(p, s));
  const tailSlope = p.legs.reduce((s, l) => s + (l.kind === "put" ? 0 : units(p, l)), 0);
  const roots: number[] = [];
  const zeroRanges: [number, number | null][] = [];
  const eps = 1e-7;
  for (let i = 0; i < points.length; i++) {
    if (Math.abs(values[i]!) < eps) roots.push(points[i]!);
    if (i + 1 < points.length) {
      if (Math.abs(values[i]!) < eps && Math.abs(values[i + 1]!) < eps)
        zeroRanges.push([points[i]!, points[i + 1]!]);
      else if (values[i]! * values[i + 1]! < 0)
        roots.push(
          points[i]! - (values[i]! * (points[i + 1]! - points[i]!)) / (values[i + 1]! - values[i]!),
        );
    }
  }
  const last = points.length - 1;
  if (tailSlope !== 0) {
    const root = points[last]! - values[last]! / tailSlope;
    if (root > points[last]!) roots.push(root);
  } else if (Math.abs(values[last]!) < eps) zeroRanges.push([points[last]!, null]);
  return {
    maxProfit: tailSlope > 0 ? Infinity : Math.max(0, ...values),
    maxLoss: tailSlope < 0 ? Infinity : Math.max(0, -Math.min(...values)),
    breakevens: [...new Set(roots.map((r) => Number(r.toFixed(6))))].sort((a, b) => a - b),
    zeroRanges,
  };
}
export function positionGreeks(p: OptionPlan, price: number, days: number, iv: number) {
  const h = Math.max(0.001, price * 0.001),
    center = pnl(p, price, days, iv);
  return {
    delta: (pnl(p, price + h, days, iv) - pnl(p, price - h, days, iv)) / (2 * h),
    gamma: (pnl(p, price + h, days, iv) - 2 * center + pnl(p, price - h, days, iv)) / (h * h),
    theta: days > 0 ? pnl(p, price, Math.max(0, days - 1), iv) - center : null,
    vega: days > 0 ? pnl(p, price, days, iv + 1) - center : 0,
  };
}
