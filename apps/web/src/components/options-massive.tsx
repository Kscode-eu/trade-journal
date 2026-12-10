"use client";
import { useEffect, useRef, useState } from "react";
import { Database, KeyRound } from "lucide-react";
import { Button } from "./ui/button";
import type { MassiveContract } from "@/server/massive-options";
import type { OptionPlan } from "@/lib/options-engine";
const field = "h-9 w-full rounded-md border bg-background px-2 text-sm";
async function json(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? "Data request failed.");
  return body;
}
export function OptionsMassive({
  plan,
  onImport,
}: {
  plan: OptionPlan;
  onImport: (
    contract: MassiveContract,
    close: number,
    timestamp: string,
    side: "buy" | "sell",
  ) => void;
}) {
  const [status, setStatus] = useState<{ configured: boolean; source: string } | null>(null);
  const [key, setKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const latestPlan = useRef(plan);
  latestPlan.current = plan;
  const [symbol, setSymbol] = useState(plan.symbol);
  const [expiration, setExpiration] = useState("");
  const [contracts, setContracts] = useState<MassiveContract[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [scope, setScope] = useState("");
  const [selected, setSelected] = useState("");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  useEffect(() => {
    let active = true;
    json("/api/options/connection")
      .then((s) => {
        if (active) setStatus(s);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function run(fn: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Request failed.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function connect(remove = false) {
    await run(async () => {
      setStatus(
        await json("/api/options/connection", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: remove ? null : key }),
        }),
      );
      setKey("");
      setNotice(
        remove ? "Connection removed." : "Key saved encrypted. Look up contracts to verify access.",
      );
    });
  }
  async function lookup(more = false) {
    await run(async () => {
      const params = new URLSearchParams({ symbol, expiration });
      if (more && cursor) params.set("cursor", cursor);
      const data = await json(`/api/options/contracts?${params}`);
      setContracts((old) =>
        more
          ? [
              ...old,
              ...data.contracts.filter(
                (c: MassiveContract) => !old.some((o) => o.ticker === c.ticker),
              ),
            ]
          : data.contracts,
      );
      setCursor(data.cursor);
      setScope(`${symbol}|${expiration}`);
      if (!more) setSelected("");
      setNotice(
        data.contracts.length
          ? "Reference contracts loaded. Select one to fetch its historical close."
          : "No contracts found for this symbol and expiration. Try another listed expiration.",
      );
    });
  }
  const current = scope === `${symbol}|${expiration}`;
  const contract = current ? contracts.find((c) => c.ticker === selected) : undefined;
  return (
    <details className="rounded-xl border bg-card">
      <summary className="flex cursor-pointer items-center gap-2 p-4 text-sm font-medium">
        <Database className="size-4 text-brand" /> Massive options data{" "}
        <span className="ml-auto rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">
          Basic · end of day
        </span>
      </summary>
      <div className="space-y-4 border-t p-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Browse actual contracts and add a leg using its previous-session close. Free tier: 5
          calls/minute. Cached for 5 minutes. No live bid/ask, snapshot IV or underlying price is
          included. Set spot and IV in the builder.
        </p>
        <div className="flex flex-wrap items-end gap-2">
          {status?.source !== "environment" && (
            <label className="min-w-40 flex-1 text-xs text-muted-foreground">
              {status?.configured ? "Replace API key" : "Massive API key"}
              <input
                type="password"
                autoComplete="off"
                value={key}
                disabled={busy}
                onChange={(e) => setKey(e.target.value)}
                className={`${field} mt-1`}
                placeholder="Stored encrypted on the server"
              />
            </label>
          )}
          {status?.source === "environment" ? (
            <p className="text-xs">Connected via MASSIVE_API_KEY.</p>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || !key.trim()}
                onClick={() => void connect()}
              >
                <KeyRound /> Save key
              </Button>
              {status?.configured && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void connect(true)}
                >
                  Disconnect
                </Button>
              )}
            </>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="text-xs text-muted-foreground">
            Underlying
            <input
              aria-label="Massive underlying"
              value={symbol}
              disabled={busy}
              maxLength={16}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              className={`${field} mt-1`}
            />
          </label>
          <label className="text-xs text-muted-foreground">
            Expiration
            <input
              type="date"
              aria-label="Massive expiration"
              value={expiration}
              disabled={busy}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => setExpiration(e.target.value)}
              className={`${field} mt-1`}
            />
          </label>
          <Button
            className="self-end"
            variant="outline"
            disabled={busy || !status?.configured || !expiration || !symbol}
            onClick={() => void lookup()}
          >
            Find contracts
          </Button>
        </div>
        {current && contracts.length > 0 && (
          <div className="space-y-3">
            <label className="block text-xs text-muted-foreground">
              Listed contracts ({contracts.length}
              {cursor ? "+" : ""})
              <select
                className={`${field} mt-1`}
                value={selected}
                disabled={busy}
                onChange={(e) => setSelected(e.target.value)}
              >
                <option value="">Select a contract</option>
                {contracts.map((c) => (
                  <option key={c.ticker} value={c.ticker} disabled={!c.standard}>
                    {c.kind.toUpperCase()} ${c.strike} · {c.expiration} · {c.exercise}
                    {!c.standard ? " · adjusted / unsupported" : ""}
                  </option>
                ))}
              </select>
            </label>
            {cursor && (
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => void lookup(true)}>
                Load more contracts (1 API call)
              </Button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Imported leg side"
                className={`${field} !w-24`}
                value={side}
                disabled={busy}
                onChange={(e) => setSide(e.target.value as "buy" | "sell")}
              >
                <option value="buy">Buy</option>
                <option value="sell">Sell</option>
              </select>
              <Button
                disabled={busy || !contract || plan.legs.length >= 12}
                onClick={() =>
                  void run(async () => {
                    if (!contract) return;
                    if (contract.underlying !== plan.symbol.toUpperCase())
                      throw new Error(
                        "Set the builder symbol to match this underlying before adding a leg.",
                      );
                    if (plan.multiplier !== 100)
                      throw new Error(
                        "Set the builder multiplier to 100 before adding a standard contract.",
                      );
                    if (
                      plan.legs.some((l) => l.quote && l.quote.expiration !== contract.expiration)
                    )
                      throw new Error(
                        "All imported legs must share an expiration. Remove the other dated legs first.",
                      );
                    const data = await json(
                      `/api/options/close?ticker=${encodeURIComponent(contract.ticker)}`,
                    );
                    const latest = latestPlan.current;
                    if (
                      latest.symbol.toUpperCase() !== contract.underlying ||
                      latest.multiplier !== 100 ||
                      latest.legs.length >= 12 ||
                      latest.legs.some((l) => l.quote && l.quote.expiration !== contract.expiration)
                    )
                      throw new Error(
                        "The builder changed while loading. Check its symbol, multiplier and expiration, then try again.",
                      );
                    onImport(contract, data.close, data.timestamp, side);
                    setNotice(
                      `Added ${contract.ticker} using the close from ${new Date(data.timestamp).toLocaleDateString("en-US", { timeZone: "America/New_York" })}. All legs now use the selected expiration horizon. Verify existing legs before trading.`,
                    );
                  })
                }
              >
                {busy ? "Loading…" : "Add leg with EOD close"}
              </Button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Adds to your current legs and sets their shared time horizon. Adjusted deliverables
              are excluded. Closing prices may be stale and are not fill estimates.
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-xs text-muted-foreground">
            {notice}
          </p>
        )}
        <a
          href="https://massive.com/options"
          target="_blank"
          rel="noreferrer"
          className="text-xs text-brand underline"
        >
          Massive data coverage & plans ↗
        </a>
      </div>
    </details>
  );
}
