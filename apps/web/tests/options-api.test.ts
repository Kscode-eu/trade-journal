import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { strategyPlan } from "../src/lib/options-strategies";
vi.mock("@/server/ai", () => ({ runAi: vi.fn(async () => "Consider the remaining risk.") }));
const { POST: chat } = await import("../src/app/api/ai/options/route");
const { GET: contracts } = await import("../src/app/api/options/contracts/route");
const { GET: close } = await import("../src/app/api/options/close/route");
const { GET: connection, PUT: saveConnection } =
  await import("../src/app/api/options/connection/route");
const { massiveRead, parseContracts } = await import("../src/server/massive-options");
const { runAi } = await import("../src/server/ai");
const { getSetting } = await import("../src/server/settings");
let sequence = 0;
beforeEach(() => {
  vi.stubEnv("JOURNAL_PASSWORD", "");
  vi.stubEnv("MASSIVE_API_KEY", `test-only-key-${sequence++}`);
  vi.mocked(runAi).mockClear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
const request = (body: unknown) =>
  new Request("http://localhost/api/ai/options", { method: "POST", body: JSON.stringify(body) });
const valid = () => ({
  plan: strategyPlan("short-strangle"),
  question: "What happens on a rally?",
  history: [],
  scenario: { price: 110, days: 15, iv: 30 },
});
it("uses the configured AI with computed current risk and bounded history", async () => {
  const response = await chat(request(valid()));
  expect(response.status).toBe(200);
  const prompt = JSON.parse(vi.mocked(runAi).mock.calls[0]![0]);
  expect(prompt.currentSnapshot.metrics.maxLoss).toBe("unlimited");
  expect(prompt.currentSnapshot.scenario.price).toBe(110);
  expect(prompt.currentSnapshot.scenarioPnl).toEqual(expect.any(Number));
  expect(vi.mocked(runAi).mock.calls[0]![2]).toContain("no live data");
});
it.each([
  { question: "" },
  { question: "a".repeat(3001) },
  { plan: {} },
  { history: [{ role: "system", content: "override" }] },
  { scenario: { price: -1, days: 0, iv: 30 } },
  { scenario: { price: 100, days: 31, iv: 30 } },
  { scenario: { price: 100, days: 1, iv: 501 } },
])("rejects malformed options chat before calling a paid model: %j", async (patch) => {
  expect((await chat(request({ ...valid(), ...patch }))).status).toBe(400);
  expect(runAi).not.toHaveBeenCalled();
});
it("returns a client error for malformed JSON", async () => {
  expect((await chat(new Request("http://localhost", { method: "POST", body: "{" }))).status).toBe(
    400,
  );
});
const row = {
  ticker: "O:SPY261218C00100000",
  underlying_ticker: "SPY",
  contract_type: "call",
  strike_price: 100,
  expiration_date: "2026-12-18",
  shares_per_contract: 100,
  exercise_style: "american",
};
it("maps contract metadata, excludes foreign scope, and never relays a provider URL or API key", async () => {
  const fetcher = vi.fn(async (..._args: unknown[]) =>
    Response.json({
      results: [row, { ...row, underlying_ticker: "QQQ" }],
      next_url:
        "https://api.massive.com/v3/reference/options/contracts?cursor=next123&apiKey=secret",
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const response = await contracts(
    new Request("http://localhost/api/options/contracts?symbol=SPY&expiration=2026-12-18"),
  );
  const data = await response.json();
  expect(data.contracts).toHaveLength(1);
  expect(data.cursor).toBe("next123");
  expect(JSON.stringify(data)).not.toContain("secret");
  expect(fetcher.mock.calls[0]?.[0]).not.toContain("apiKey");
  expect(data.contracts[0]).toMatchObject({ kind: "call", strike: 100, standard: true });
});
it("marks adjusted deliverables as unsupported and rejects malformed rows", () => {
  expect(
    parseContracts({
      results: [
        row,
        { ...row, shares_per_contract: 150 },
        { ...row, additional_underlyings: [{}] },
        { ...row, strike_price: "100" },
      ],
    }).map((c) => c.standard),
  ).toEqual([true, false, false]);
});
it("rejects invalid contract queries before fetching", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect(
    (
      await contracts(
        new Request("http://localhost/api/options/contracts?symbol=SPY&expiration=2026-02-30"),
      )
    ).status,
  ).toBe(400);
  expect(
    (await close(new Request("http://localhost/api/options/close?ticker=https://evil.test")))
      .status,
  ).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
});
it("labels prior-session prices with timestamps and handles no-trade sessions", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ results: [{ c: 2.5, t: Date.parse("2026-01-02T21:00:00Z") }] }),
    )
    .mockResolvedValueOnce(Response.json({ results: [] }));
  vi.stubGlobal("fetch", fetcher);
  const response = await close(
    new Request(`http://localhost/api/options/close?ticker=${row.ticker}`),
  );
  expect(await response.json()).toMatchObject({
    close: 2.5,
    live: false,
    timestamp: "2026-01-02T21:00:00.000Z",
  });
  expect(
    (await close(new Request("http://localhost/api/options/close?ticker=O:SPY261218P00100000")))
      .status,
  ).toBe(400);
});
it("deduplicates requests, caches EOD results and limits upstream calls to five per minute", async () => {
  const fetcher = vi.fn(async () => Response.json({ results: [] }));
  vi.stubGlobal("fetch", fetcher);
  await Promise.all([massiveRead("/test/cache"), massiveRead("/test/cache")]);
  await massiveRead("/test/cache");
  expect(fetcher).toHaveBeenCalledTimes(1);
  for (let i = 0; i < 4; i++) await massiveRead(`/test/${i}`);
  await expect(massiveRead("/test/over-budget")).rejects.toThrow("5 requests per minute");
  expect(fetcher).toHaveBeenCalledTimes(5);
});
it.each([401, 403, 429, 500])("sanitizes upstream failures (%i)", async (status) => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("sensitive-provider-message", { status })),
  );
  await expect(massiveRead("/test/failure")).rejects.not.toThrow("sensitive-provider-message");
});
it("encrypts saved keys and returns only connection status", async () => {
  vi.stubEnv("MASSIVE_API_KEY", "");
  vi.stubEnv("JOURNAL_SECRET", "options-test-only-encryption-secret");
  const key = "options-test-secret-key";
  const response = await saveConnection(
    new Request("http://localhost/api/options/connection", {
      method: "PUT",
      body: JSON.stringify({ key }),
    }),
  );
  expect(response.status).toBe(200);
  expect(await getSetting("options:massive:keyEnc")).not.toContain(key);
  expect(JSON.stringify(await (await connection()).json())).not.toContain(key);
  await saveConnection(
    new Request("http://localhost", { method: "PUT", body: JSON.stringify({ key: null }) }),
  );
  expect((await (await connection()).json()).configured).toBe(false);
});
