import { createHash } from "node:crypto";
import { decryptJson, encryptJson } from "./crypto";
import { deleteSetting, getSetting, setSetting } from "./settings";
import { RequestError } from "./api";
const setting = "options:massive:keyEnc";
export async function massiveStatus() {
  const env = Boolean(process.env.MASSIVE_API_KEY?.trim());
  return {
    configured: env || Boolean(await getSetting(setting)),
    source: env ? "environment" : "saved",
  };
}
export async function saveMassiveKey(key: unknown) {
  if (process.env.MASSIVE_API_KEY?.trim())
    throw new RequestError("Manage MASSIVE_API_KEY in the server environment.");
  if (key === null) return deleteSetting(setting);
  if (typeof key !== "string" || !/^[A-Za-z0-9_-]{8,256}$/.test(key.trim()))
    throw new RequestError("Enter a valid Massive API key.");
  await setSetting(setting, encryptJson(key.trim()));
}
async function massiveKey() {
  if (process.env.MASSIVE_API_KEY?.trim()) return process.env.MASSIVE_API_KEY.trim();
  const encrypted = await getSetting(setting);
  if (!encrypted)
    throw new RequestError("Connect your Massive API key in the Option Visualizer first.");
  try {
    return decryptJson<string>(encrypted);
  } catch {
    throw new RequestError(
      "Save your Massive API key again; the stored key could not be unlocked.",
    );
  }
}
// Shared across hot reloads. A single-process limiter; provider also enforces account-wide usage.
const globalStore = globalThis as unknown as {
  __massiveOptions?: {
    calls: Map<string, number[]>;
    cache: Map<string, { expires: number; value: unknown }>;
    flights: Map<string, Promise<unknown>>;
  };
};
const store: NonNullable<typeof globalStore.__massiveOptions> = (globalStore.__massiveOptions ??= {
  calls: new Map(),
  cache: new Map(),
  flights: new Map(),
});
export async function massiveRead(path: string): Promise<Record<string, unknown>> {
  const key = await massiveKey();
  const identity = createHash("sha256").update(key).digest("hex");
  const cacheKey = `${identity}:${path}`;
  const cached = store.cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.value as Record<string, unknown>;
  const existing = store.flights.get(cacheKey);
  if (existing) return existing as Promise<Record<string, unknown>>;
  const task = (async () => {
    const now = Date.now();
    for (const [id, times] of store.calls)
      if (!times.some((t) => now - t < 60_000)) store.calls.delete(id);
    const recent = (store.calls.get(identity) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= 5)
      throw new RequestError(
        `Massive Basic allows 5 requests per minute. Try again in ${Math.ceil((60_000 - (now - recent[0]!)) / 1000)} seconds.`,
      );
    store.calls.set(identity, [...recent, now]);
    let response: Response;
    try {
      response = await fetch(`https://api.massive.com${path}`, {
        headers: { Authorization: `Bearer ${key}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new RequestError("Massive could not be reached. Try again shortly.");
    }
    if (response.status === 401)
      throw new RequestError("Massive rejected the API key. Check your connection.");
    if (response.status === 403)
      throw new RequestError(
        "Your Massive subscription does not grant this data. Manual inputs remain available.",
      );
    if (response.status === 429)
      throw new RequestError(
        "Massive's account rate limit was reached. Wait a minute before retrying.",
      );
    if (!response.ok) throw new RequestError("Massive data request failed. Try again shortly.");
    let data: Record<string, unknown>;
    try {
      data = await response.json();
    } catch {
      throw new RequestError("Massive returned an unreadable response.");
    }
    if (
      !data ||
      typeof data !== "object" ||
      ["ERROR", "NOT_AUTHORIZED"].includes(String(data.status))
    )
      throw new RequestError("Massive could not provide this data for your subscription.");
    if (store.cache.size >= 200) store.cache.delete(store.cache.keys().next().value!);
    store.cache.set(cacheKey, { value: data, expires: Date.now() + 5 * 60_000 });
    return data;
  })();
  store.flights.set(cacheKey, task);
  try {
    return await task;
  } finally {
    store.flights.delete(cacheKey);
  }
}
export interface MassiveContract {
  ticker: string;
  underlying: string;
  kind: "call" | "put";
  strike: number;
  expiration: string;
  multiplier: number;
  exercise: string;
  standard: boolean;
}
export function parseContracts(data: Record<string, unknown>): MassiveContract[] {
  if (data.results === undefined) return [];
  if (!Array.isArray(data.results))
    throw new RequestError("Massive returned an invalid contract list.");
  return data.results.flatMap((r): MassiveContract[] => {
    if (
      !r ||
      typeof r !== "object" ||
      !/^O:[A-Z0-9.]+$/.test(r.ticker) ||
      typeof r.underlying_ticker !== "string" ||
      !["call", "put"].includes(r.contract_type) ||
      !Number.isFinite(r.strike_price) ||
      r.strike_price <= 0 ||
      !validDate(r.expiration_date) ||
      !Number.isInteger(r.shares_per_contract) ||
      r.shares_per_contract <= 0
    )
      return [];
    return [
      {
        ticker: r.ticker,
        underlying: r.underlying_ticker,
        kind: r.contract_type,
        strike: r.strike_price,
        expiration: r.expiration_date,
        multiplier: r.shares_per_contract,
        exercise: String(r.exercise_style ?? "unknown"),
        standard:
          r.shares_per_contract === 100 && !r.additional_underlyings?.length && !r.correction,
      },
    ];
  });
}
export function validDate(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v
  );
}
export function nextCursor(next: unknown) {
  if (typeof next !== "string") return null;
  try {
    const url = new URL(next);
    return url.pathname === "/v3/reference/options/contracts"
      ? url.searchParams.get("cursor")
      : null;
  } catch {
    return null;
  }
}
