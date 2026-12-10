"use client";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChartNoAxesCombined, Download, Plus, Save, Trash2 } from "lucide-react";
import {
  Line,
  LineChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "./ui/button";
import { OptionsChat } from "./options-chat";
import { OptionsMassive } from "./options-massive";
import {
  entryDebit,
  expirationMetrics,
  isOptionPlan,
  pnl,
  positionGreeks,
  type OptionLeg,
  type OptionPlan,
} from "@/lib/options-engine";
import {
  OPTION_LESSONS,
  OPTION_SOURCES,
  OPTION_STRATEGIES,
  strategyPlan,
} from "@/lib/options-strategies";
const storageKey = "journal-option-plans-v1";
const draftKey = "journal-option-draft-v1";
const field =
  "h-9 w-full min-w-0 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";
const money = (v: number) =>
  Number.isFinite(v)
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 2,
      }).format(v)
    : "Unlimited";
function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 1e7,
  step = 0.01,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <label className="block min-w-0 text-xs text-muted-foreground">
      {label}
      <input
        type="number"
        className={`${field} mt-1 tabular-nums`}
        value={draft}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setDraft(e.target.value);
          const v = Number(e.target.value);
          if (
            e.target.value !== "" &&
            Number.isFinite(v) &&
            v >= min &&
            v <= max &&
            (step !== 1 || Number.isInteger(v))
          )
            onChange(v);
        }}
        onBlur={() => setDraft(String(value))}
      />
    </label>
  );
}
function Stat({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 break-words text-lg font-semibold tabular-nums">{value}</div>
      {help && <p className="mt-1 text-[10px] text-muted-foreground">{help}</p>}
    </div>
  );
}
function withCurrentHorizon(p: OptionPlan) {
  const dates = [...new Set(p.legs.flatMap((l) => (l.quote ? [l.quote.expiration] : [])))];
  return dates.length === 1
    ? {
        ...p,
        days: Math.max(0, Math.ceil((Date.parse(`${dates[0]}T21:00:00Z`) - Date.now()) / 86400000)),
      }
    : p;
}
export function OptionVisualizer() {
  const [plan, setPlan] = useState<OptionPlan>(() => strategyPlan());
  const [template, setTemplate] = useState("bull-call");
  const [outlook, setOutlook] = useState("All outlooks");
  const [tab, setTab] = useState("build");
  const [saved, setSaved] = useState<OptionPlan[]>([]);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const [scenarioPrice, setScenarioPrice] = useState(100);
  const [elapsed, setElapsed] = useState(0);
  const [ivShift, setIvShift] = useState(0);
  const [range, setRange] = useState(30);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSaved(parsed.filter(isOptionPlan).slice(0, 30));
      }
      const draft = localStorage.getItem(draftKey);
      if (draft) {
        const parsed = JSON.parse(draft);
        if (isOptionPlan(parsed)) {
          const restored = withCurrentHorizon(parsed);
          setPlan(restored);
          setScenarioPrice(restored.spot);
          setTemplate("");
        }
      }
    } catch {
      setNotice(
        "Browser storage is unavailable or invalid. You can still build and export a plan.",
      );
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(plan));
    } catch {
      setNotice("Draft could not be saved in this browser. Export your plan to keep it.");
    }
  }, [plan, ready]);
  const metrics = useMemo(() => expirationMetrics(plan), [plan]);
  const days = Math.max(0, plan.days - elapsed),
    iv = Math.max(0, Math.min(500, plan.iv + ivShift));
  const scenario = { price: scenarioPrice, days, iv };
  const scenarioPnl = pnl(plan, scenarioPrice, days, iv);
  const greeks = positionGreeks(plan, scenarioPrice, days, iv);
  const debit = entryDebit(plan);
  const chosen = OPTION_STRATEGIES.find((s) => s.id === template);
  const chart = useMemo(() => {
    const strikes = plan.legs.filter((l) => l.kind !== "stock").map((l) => l.strike);
    const low = Math.max(
      0,
      Math.min(
        plan.spot * (1 - range / 100),
        ...strikes.map((s) => s * 0.95),
        scenarioPrice * 0.95,
      ),
    );
    const high = Math.max(
      plan.spot * (1 + range / 100),
      ...strikes.map((s) => s * 1.05),
      scenarioPrice * 1.05,
    );
    const prices = [
      ...new Set([
        ...Array.from({ length: 121 }, (_, i) => low + ((high - low) * i) / 120),
        ...strikes,
        plan.spot,
        scenarioPrice,
      ]),
    ].sort((a, b) => a - b);
    return prices.map((price) => ({
      price,
      expiry: pnl(plan, price),
      scenario: pnl(plan, price, days, iv),
    }));
  }, [plan, days, iv, range, scenarioPrice]);
  function update(partial: Partial<OptionPlan>) {
    setPlan((p) => ({ ...p, ...partial }));
  }
  function editLeg(id: string, partial: Partial<OptionLeg>) {
    setTemplate("");
    setPlan((p) => ({
      ...p,
      legs: p.legs.map((l) =>
        l.id === id
          ? {
              ...l,
              ...partial,
              ...("premium" in partial || "strike" in partial || "kind" in partial
                ? { quote: undefined }
                : {}),
            }
          : l,
      ),
    }));
  }
  function load(p: OptionPlan) {
    const next = withCurrentHorizon(p);
    setPlan(next);
    setScenarioPrice(next.spot);
    setElapsed(0);
    setIvShift(0);
    setTemplate("");
    setNotice(`Loaded ${next.name}.`);
  }
  function save() {
    const next = [plan, ...saved.filter((s) => s.name !== plan.name)].slice(0, 30);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setSaved(next);
      setNotice(`Saved “${plan.name}” in this browser. Saving the same name replaces it.`);
    } catch {
      setNotice("Could not save in this browser. Export the plan instead.");
    }
  }
  function exportPlan() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      plan,
      scenario,
      results: {
        ...metrics,
        maxProfit: Number.isFinite(metrics.maxProfit) ? metrics.maxProfit : "unlimited",
        maxLoss: Number.isFinite(metrics.maxLoss) ? metrics.maxLoss : "unlimited",
        scenarioPnl,
      },
      assumptions:
        "USD. One expiration. European Black–Scholes interim estimates; intrinsic expiry payoff. Prices are manual, illustrative or dated Massive closes. No live quotes or execution. See sources.",
      sources: OPTION_SOURCES,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `options-${plan.symbol.replace(/[^a-z0-9-]/gi, "") || "plan"}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const shortOptions = plan.legs.filter((l) => l.side === "sell" && l.kind !== "stock");
  const stress = [
    { name: "Down 10%", price: plan.spot * 0.9, iv: plan.iv },
    { name: "Sideways", price: plan.spot, iv: plan.iv },
    { name: "Up 10%", price: plan.spot * 1.1, iv: plan.iv },
    { name: "IV crush −10 points", price: plan.spot, iv: Math.max(0, plan.iv - 10) },
    { name: "Selloff + IV spike", price: plan.spot * 0.9, iv: Math.min(500, plan.iv + 15) },
  ];
  const breakevens = metrics.zeroRanges.length
    ? `${metrics.breakevens.map(money).join(", ")}${metrics.breakevens.length ? "; " : ""}zero-P/L range(s)`
    : metrics.breakevens.map(money).join(" / ") || "None";
  return (
    <div>
      <header className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <ChartNoAxesCombined className="size-5 text-brand" />
        <h1 className="mr-auto text-base font-semibold">Option Visualizer</h1>
        <Button variant="outline" size="sm" onClick={exportPlan}>
          <Download /> Export plan
        </Button>
        <Button size="sm" onClick={save} disabled={!ready}>
          <Save /> Save strategy
        </Button>
      </header>
      <div className="space-y-5 p-4 lg:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="mb-1 text-[10px] font-medium uppercase tracking-[0.2em] text-brand">
              Options laboratory
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">
              Build a position. Understand the possibilities.
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              Shape your strategy, stress test the outcome, and plan your next decision.
            </p>
          </div>
          <span className="rounded-full border px-3 py-1.5 text-xs text-muted-foreground">
            Research & planning · USD
          </span>
        </div>
        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs"
          >
            <span className="flex-1">{notice}</span>
            <button aria-label="Dismiss notification" onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        )}
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="min-w-0 space-y-4">
            <div
              className="flex gap-1 rounded-lg border bg-card p-1"
              role="tablist"
              aria-label="Options workspace"
            >
              {[
                ["build", "Strategy builder"],
                ["manage", "What if & manage"],
                ["learn", "Learn options"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  id={`tab-${id}`}
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls={`panel-${id}`}
                  className={`flex-1 rounded-md px-2 py-2 text-xs font-medium ${tab === id ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted"}`}
                  tabIndex={tab === id ? 0 : -1}
                  onKeyDown={(event) => {
                    const ids = ["build", "manage", "learn"];
                    const index = ids.indexOf(tab);
                    const next =
                      event.key === "ArrowRight"
                        ? ids[(index + 1) % 3]
                        : event.key === "ArrowLeft"
                          ? ids[(index + 2) % 3]
                          : event.key === "Home"
                            ? ids[0]
                            : event.key === "End"
                              ? ids[2]
                              : undefined;
                    if (next) {
                      event.preventDefault();
                      setTab(next);
                      document.getElementById(`tab-${next}`)?.focus();
                    }
                  }}
                  onClick={() => setTab(id!)}
                >
                  {label}
                </button>
              ))}
            </div>
            {tab === "build" && (
              <div
                id="panel-build"
                role="tabpanel"
                aria-labelledby="tab-build"
                className="space-y-4"
              >
                <section className="space-y-4 rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">Start with a strategy</h3>
                    <span className="text-[11px] text-muted-foreground">
                      18 templates · fully editable
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[150px_1fr_auto]">
                    <select
                      aria-label="Strategy outlook"
                      className={field}
                      value={outlook}
                      onChange={(e) => setOutlook(e.target.value)}
                    >
                      {["All outlooks", "Bullish", "Bearish", "Neutral", "Big move", "Hedge"].map(
                        (o) => (
                          <option key={o}>{o}</option>
                        ),
                      )}
                    </select>
                    <select
                      aria-label="Strategy template"
                      className={field}
                      value={template}
                      onChange={(e) => setTemplate(e.target.value)}
                    >
                      <option value="">Custom strategy</option>
                      {OPTION_STRATEGIES.filter(
                        (s) =>
                          outlook === "All outlooks" || s.outlook === outlook || s.id === template,
                      ).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · {s.outlook}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="outline"
                      disabled={!template}
                      onClick={() => {
                        const next = strategyPlan(template, plan.spot, plan.symbol);
                        setPlan(next);
                        setScenarioPrice(next.spot);
                        setElapsed(0);
                        setIvShift(0);
                        setNotice(
                          "Template loaded with illustrative model premiums. Replace them with your planned fills or Massive EOD data.",
                        );
                      }}
                    >
                      Load template
                    </Button>
                  </div>
                  {chosen && (
                    <div className="rounded-lg bg-muted/30 p-3 text-xs leading-relaxed">
                      <p>{chosen.description}</p>
                      <p className="mt-2 text-muted-foreground">
                        <strong>Watch:</strong> {chosen.watch}
                      </p>
                      <p className="mt-2 text-[10px] text-muted-foreground">
                        Template guide. Loading replaces the current legs and resets model
                        assumptions.
                      </p>
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs text-muted-foreground">
                      Strategy name
                      <input
                        className={`${field} mt-1`}
                        maxLength={120}
                        value={plan.name}
                        onChange={(e) => update({ name: e.target.value })}
                      />
                    </label>
                    <label className="text-xs text-muted-foreground">
                      Underlying symbol
                      <input
                        className={`${field} mt-1`}
                        maxLength={24}
                        value={plan.symbol}
                        onChange={(e) => {
                          setTemplate("");
                          update({
                            symbol: e.target.value.toUpperCase(),
                            legs: plan.legs.map((l) => ({ ...l, quote: undefined })),
                          });
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <NumberField
                      label="Underlying price ($)"
                      value={plan.spot}
                      min={0.01}
                      onChange={(v) => {
                        update({ spot: v });
                        setScenarioPrice(v);
                      }}
                    />
                    <NumberField
                      label="Days to shared expiry"
                      value={plan.days}
                      max={3650}
                      step={1}
                      onChange={(v) => {
                        update({
                          days: v,
                          legs: plan.legs.map((l) => ({ ...l, quote: undefined })),
                        });
                        setElapsed(Math.min(elapsed, v));
                      }}
                    />
                    <NumberField
                      label="Implied volatility (%)"
                      value={plan.iv}
                      max={500}
                      onChange={(v) => {
                        update({ iv: v });
                        setIvShift(0);
                      }}
                    />
                    <NumberField
                      label="Total entry + exit fees ($)"
                      value={plan.fees}
                      max={1e8}
                      onChange={(v) => update({ fees: v })}
                    />
                  </div>
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer">
                      Pricing assumptions & contract size
                    </summary>
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <NumberField
                        label="Rate (%)"
                        value={plan.rate}
                        min={-20}
                        max={100}
                        onChange={(v) => update({ rate: v })}
                      />
                      <NumberField
                        label="Dividend yield (%)"
                        value={plan.dividend}
                        max={100}
                        onChange={(v) => update({ dividend: v })}
                      />
                      <NumberField
                        label="Shares / contract"
                        value={plan.multiplier}
                        min={1}
                        max={10000}
                        step={1}
                        onChange={(v) =>
                          update({
                            multiplier: v,
                            legs: plan.legs.map((l) => ({ ...l, quote: undefined })),
                          })
                        }
                      />
                    </div>
                    <p className="mt-2 leading-relaxed">
                      One underlying, one expiration, one IV for all options. No automatic premium
                      repricing when assumptions change: premiums represent entry cost. Stock
                      quantities are shares. Interim values use European Black–Scholes; American
                      exercise, discrete dividends, borrowing costs and slippage are excluded.
                    </p>
                  </details>
                </section>
                <OptionsMassive
                  plan={plan}
                  onImport={(contract, close, timestamp, side) => {
                    const expiryDays = Math.max(
                      0,
                      Math.ceil(
                        (Date.parse(`${contract.expiration}T21:00:00Z`) - Date.now()) / 86400000,
                      ),
                    );
                    setTemplate("");
                    setElapsed(0);
                    setPlan((p) => ({
                      ...p,
                      days: expiryDays,
                      legs: [
                        ...p.legs,
                        {
                          id: crypto.randomUUID(),
                          kind: contract.kind,
                          side,
                          quantity: 1,
                          strike: contract.strike,
                          premium: close,
                          quote: {
                            ticker: contract.ticker,
                            timestamp,
                            expiration: contract.expiration,
                          },
                        },
                      ],
                    }));
                  }}
                />
                <section className="rounded-xl border bg-card p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Position legs</h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={plan.legs.length >= 12}
                      onClick={() => {
                        setTemplate("");
                        update({
                          legs: [
                            ...plan.legs,
                            {
                              id: crypto.randomUUID(),
                              kind: "call",
                              side: "buy",
                              quantity: 1,
                              strike: plan.spot,
                              premium: 0,
                            },
                          ],
                        });
                      }}
                    >
                      <Plus /> Add leg
                    </Button>
                  </div>
                  <div className="space-y-3">
                    {plan.legs.map((leg, i) => (
                      <div key={leg.id} className="rounded-lg border bg-background/40 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span
                            className={`text-xs font-medium ${leg.side === "buy" ? "text-brand" : "text-muted-foreground"}`}
                          >
                            Leg {i + 1} · {leg.side === "buy" ? "Long" : "Short"} {leg.kind}
                          </span>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-6"
                            aria-label={`Remove leg ${i + 1}`}
                            disabled={plan.legs.length === 1}
                            onClick={() => {
                              setTemplate("");
                              update({ legs: plan.legs.filter((l) => l.id !== leg.id) });
                            }}
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                          <label className="text-xs text-muted-foreground">
                            Side
                            <select
                              aria-label={`Leg ${i + 1} side`}
                              className={`${field} mt-1`}
                              value={leg.side}
                              onChange={(e) =>
                                editLeg(leg.id, { side: e.target.value as OptionLeg["side"] })
                              }
                            >
                              <option value="buy">Buy</option>
                              <option value="sell">Sell</option>
                            </select>
                          </label>
                          <label className="text-xs text-muted-foreground">
                            Type
                            <select
                              aria-label={`Leg ${i + 1} type`}
                              className={`${field} mt-1`}
                              value={leg.kind}
                              onChange={(e) =>
                                editLeg(leg.id, { kind: e.target.value as OptionLeg["kind"] })
                              }
                            >
                              <option value="call">Call</option>
                              <option value="put">Put</option>
                              <option value="stock">Stock</option>
                            </select>
                          </label>
                          <NumberField
                            label={leg.kind === "stock" ? "Shares" : "Contracts"}
                            value={leg.quantity}
                            min={1}
                            max={1e6}
                            step={1}
                            onChange={(v) => editLeg(leg.id, { quantity: v })}
                          />
                          {leg.kind !== "stock" ? (
                            <NumberField
                              label="Strike ($)"
                              value={leg.strike}
                              min={0.01}
                              onChange={(v) => editLeg(leg.id, { strike: v })}
                            />
                          ) : (
                            <div className="self-end pb-2 text-xs text-muted-foreground">
                              Stock entry →
                            </div>
                          )}
                          <NumberField
                            label={
                              leg.kind === "stock" ? "Cost / share ($)" : "Premium / share ($)"
                            }
                            value={leg.premium}
                            onChange={(v) => editLeg(leg.id, { premium: v })}
                          />
                        </div>
                        <p className="mt-2 break-words text-[10px] text-muted-foreground">
                          {leg.quote
                            ? `Massive EOD · ${leg.quote.ticker} · close ${new Date(leg.quote.timestamp).toLocaleDateString("en-US", { timeZone: "America/New_York" })} · expiry ${leg.quote.expiration}`
                            : "Manual / illustrative entry price · verify with current broker quotes"}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}
            {tab === "learn" && (
              <section
                id="panel-learn"
                role="tabpanel"
                aria-labelledby="tab-learn"
                className="space-y-4 rounded-xl border bg-card p-4"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="size-4 text-brand" />
                  <h3 className="text-sm font-semibold">
                    Understand the position you are building
                  </h3>
                </div>
                {OPTION_LESSONS.map(([title, body]) => (
                  <details key={title} className="rounded-lg border p-3">
                    <summary className="cursor-pointer text-sm font-medium">{title}</summary>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </details>
                ))}
                <p className="text-xs text-muted-foreground">
                  Original summaries informed by the sources below. Research reviewed November 22,
                  2026.
                </p>
              </section>
            )}
            <section
              className="space-y-4 rounded-xl border bg-card p-4"
              aria-label="Payoff visualization"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Profit & loss landscape</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Whole position · after entered fees · expiry limits across all non-negative
                    prices
                  </p>
                </div>
                <select
                  aria-label="Chart price range"
                  className={`${field} !w-32`}
                  value={range}
                  onChange={(e) => setRange(Number(e.target.value))}
                >
                  {[15, 30, 50, 100].map((r) => (
                    <option key={r} value={r}>
                      Range ±{r}%
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <Stat
                  label={debit >= 0 ? "Entry debit" : "Entry credit"}
                  value={money(Math.abs(debit))}
                  help="Before total fees"
                />
                <Stat label="Max profit at expiry" value={money(metrics.maxProfit)} />
                <Stat
                  label="Max loss at expiry"
                  value={money(metrics.maxLoss)}
                  help="Not broker margin"
                />
                <Stat label="Break-even at expiry" value={breakevens} />
              </div>
              {metrics.zeroRanges.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Zero-P/L intervals:{" "}
                  {metrics.zeroRanges
                    .map(([a, b]) => `${money(a)} to ${b === null ? "∞" : money(b)}`)
                    .join("; ")}
                </p>
              )}
              {!Number.isFinite(metrics.maxLoss) && (
                <p
                  role="status"
                  className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive"
                >
                  This position has unlimited loss potential. The chart shows only a finite price
                  window.
                </p>
              )}
              <div className="flex flex-wrap gap-4 text-xs">
                <span className="flex items-center gap-2">
                  <span className="h-0.5 w-5 bg-brand" /> At expiration
                </span>
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span className="w-5 border-t-2 border-dashed border-violet-400" /> Scenario model
                  · {days} days left · {iv.toFixed(1)}% IV
                </span>
              </div>
              <div
                className="h-[300px] w-full"
                role="img"
                aria-label={`Profit and loss by underlying price. Maximum profit ${money(metrics.maxProfit)}, maximum loss ${money(metrics.maxLoss)}. Scenario P/L ${money(scenarioPnl)}. A scenario table follows.`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chart}
                    margin={{ top: 12, right: 12, bottom: 10, left: 8 }}
                    accessibilityLayer
                  >
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="price"
                      type="number"
                      domain={["dataMin", "dataMax"]}
                      tickFormatter={(v) => `$${Number(v).toFixed(0)}`}
                      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      width={65}
                      tickFormatter={(v) =>
                        Math.abs(v) >= 1000
                          ? `$${(v / 1000).toFixed(1)}k`
                          : `$${Number(v).toFixed(0)}`
                      }
                      tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                      labelFormatter={(v) => `Underlying ${money(Number(v))}`}
                      formatter={(value, name) => [
                        money(Number(value)),
                        name === "expiry" ? "At expiration" : "Scenario estimate",
                      ]}
                    />
                    <ReferenceLine y={0} stroke="var(--muted-foreground)" strokeOpacity={0.6} />
                    <ReferenceLine
                      x={plan.spot}
                      stroke="var(--muted-foreground)"
                      strokeDasharray="4 4"
                    />
                    <ReferenceLine x={scenarioPrice} stroke="#a78bfa" strokeDasharray="2 3" />
                    <Line
                      type="linear"
                      dataKey="expiry"
                      stroke="var(--brand)"
                      dot={false}
                      strokeWidth={2.5}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="scenario"
                      stroke="#a78bfa"
                      strokeDasharray="5 4"
                      dot={false}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <NumberField
                  label="Scenario underlying ($)"
                  value={scenarioPrice}
                  min={0.01}
                  onChange={setScenarioPrice}
                />
                <label className="text-xs text-muted-foreground">
                  Time elapsed: {Math.min(elapsed, plan.days)} / {plan.days} days
                  <input
                    aria-label="Time elapsed"
                    type="range"
                    min={0}
                    max={plan.days}
                    value={Math.min(elapsed, plan.days)}
                    onChange={(e) => setElapsed(Number(e.target.value))}
                    className="mt-4 w-full accent-violet-400"
                  />
                </label>
                <label className="text-xs text-muted-foreground">
                  IV change: {ivShift > 0 ? "+" : ""}
                  {ivShift} points
                  <input
                    aria-label="IV change"
                    type="range"
                    min={-Math.min(50, plan.iv)}
                    max={Math.min(100, 500 - plan.iv)}
                    value={ivShift}
                    onChange={(e) => setIvShift(Number(e.target.value))}
                    className="mt-4 w-full accent-violet-400"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                <Stat
                  label="Scenario P/L"
                  value={money(scenarioPnl)}
                  help="Model estimate, not a quote"
                />
                <Stat
                  label="Delta · $ per $1 move"
                  value={greeks.delta.toFixed(2)}
                  help={`Gamma: ${greeks.gamma.toFixed(3)}`}
                />
                <Stat
                  label="Theta · next day ($)"
                  value={greeks.theta === null ? "Expired" : money(greeks.theta)}
                />
                <Stat label="Vega · +1 IV point ($)" value={money(greeks.vega)} />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Model P/L can differ from entry P/L immediately because your entered premiums and
                the model's IV may disagree. Greeks are finite-difference estimates at the scenario
                point. They are not live market data or probabilities.
              </p>
            </section>
            {tab === "manage" && (
              <section
                id="panel-manage"
                role="tabpanel"
                aria-labelledby="tab-manage"
                className="space-y-4 rounded-xl border bg-card p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold">If the trade goes sideways</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Conditional choices to evaluate, with the cost of each change kept visible.
                  </p>
                </div>
                {chosen && chosen.name === plan.name && (
                  <p className="rounded-lg bg-muted/30 p-3 text-sm leading-relaxed">
                    {chosen.management}
                  </p>
                )}
                {[
                  [
                    "Price moves against the thesis",
                    "Recheck why you entered and your maximum acceptable dollar loss. Compare reducing or closing with holding the remaining risk. A hedge changes the payoff and costs money; model it as a new leg before deciding.",
                  ],
                  [
                    "Price stays flat",
                    "Compare today's estimated value with less time remaining. Long premium often loses time value; short premium still carries breakout risk. Avoid extending the trade solely to postpone realizing a loss.",
                  ],
                  [
                    "Volatility drops after an event",
                    "Stress test IV −10 points. A favorable price move may not offset lost time value. Check actual market prices before deciding whether the catalyst has played out.",
                  ],
                  [
                    "A short strike is threatened",
                    shortOptions.length
                      ? "Your position contains short options. Review assignment obligations, ex-dividend dates and broker buying power. Closing a spread together can avoid leaving an uncovered leg. A roll must include the old realized P/L plus the cost and risk of the new trade."
                      : "There are no short options in these legs. If you sell a leg to finance an adjustment, review the new assignment obligations and upside or downside cap.",
                  ],
                  [
                    "Expiration is close",
                    "Confirm settlement and broker cutoffs. Price changes after the close can leave one leg assigned and another unexercised. If you cannot handle the resulting shares or cash obligation, compare closing before the deadline.",
                  ],
                ].map(([title, body]) => (
                  <div key={title} className="rounded-lg border p-3">
                    <h4 className="text-sm font-medium">{title}</h4>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                ))}
              </section>
            )}
            <section className="rounded-xl border bg-card p-4">
              <h3 className="text-sm font-semibold">Scenario comparison</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Same entry premiums · {days} days remaining · click to inspect
              </p>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-2 font-normal">Scenario</th>
                      <th className="p-2 font-normal">Underlying</th>
                      <th className="p-2 font-normal">IV</th>
                      <th className="p-2 text-right font-normal">Model P/L</th>
                      <th className="py-2 text-right font-normal">Expiry P/L</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stress.map((s) => (
                      <tr key={s.name} className="border-t">
                        <td className="py-3">
                          <button
                            className="text-left hover:text-brand hover:underline"
                            onClick={() => {
                              setScenarioPrice(s.price);
                              setIvShift(s.iv - plan.iv);
                            }}
                          >
                            {s.name}
                          </button>
                        </td>
                        <td className="p-2 tabular-nums">{money(s.price)}</td>
                        <td className="p-2">{s.iv}%</td>
                        <td className="p-2 text-right tabular-nums">
                          {money(pnl(plan, s.price, days, s.iv))}
                        </td>
                        <td className="py-2 text-right tabular-nums">
                          {money(pnl(plan, s.price))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="space-y-3 rounded-xl border bg-card p-4">
              <h3 className="text-sm font-semibold">Your trade plan</h3>
              <label className="block text-xs text-muted-foreground">
                Thesis, catalyst, loss budget, exit triggers & assignment plan
                <textarea
                  value={plan.notes}
                  maxLength={6000}
                  rows={4}
                  onChange={(e) => update({ notes: e.target.value })}
                  className="mt-2 w-full rounded-lg border bg-background p-3 text-sm"
                  placeholder="Why this trade? What invalidates it? At what loss, date or price will I review it? What will I do if assigned?"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={save} disabled={!ready}>
                  <Save /> Save strategy
                </Button>
                <Button variant="ghost" size="sm" onClick={exportPlan}>
                  <Download /> Export JSON
                </Button>
                <label className="inline-flex cursor-pointer items-center rounded-md border px-3 text-xs">
                  Import plan
                  <input
                    aria-label="Import options plan"
                    className="sr-only"
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      try {
                        if (file.size > 100000) throw new Error("Plan file is too large.");
                        const data = JSON.parse(await file.text());
                        if (data.version !== 1 || !isOptionPlan(data.plan))
                          throw new Error("This file is not a valid options plan.");
                        load(data.plan);
                      } catch (error) {
                        setNotice(
                          error instanceof Error ? error.message : "Could not import plan.",
                        );
                      }
                    }}
                  />
                </label>
              </div>
              <p className="text-[10px] text-muted-foreground">
                Draft and saved strategies stay in this browser. Export to keep a portable copy.
                Planning only; no orders are submitted.
              </p>
              {saved.length > 0 && (
                <div className="space-y-1 border-t pt-3">
                  <p className="mb-2 text-xs font-medium">Saved strategies</p>
                  {saved.map((s, i) => (
                    <div key={`${s.name}-${i}`} className="flex items-center gap-2">
                      <button
                        className="min-w-0 flex-1 truncate rounded-md p-2 text-left text-xs hover:bg-accent"
                        onClick={() => load(s)}
                      >
                        {s.name || "Untitled"} · {s.symbol} · {s.legs.length} legs
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={`Delete saved ${s.name}`}
                        onClick={() => {
                          const next = saved.filter((_, n) => n !== i);
                          try {
                            localStorage.setItem(storageKey, JSON.stringify(next));
                            setSaved(next);
                          } catch {
                            setNotice("Could not update browser storage.");
                          }
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>
            <details className="rounded-xl border p-4">
              <summary className="cursor-pointer text-xs font-medium">
                Research & source library
              </summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {OPTION_SOURCES.map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-brand hover:underline"
                  >
                    {s.name} ↗
                  </a>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-muted-foreground">
                Strategy selection, risk explanations and original summaries draw on these
                educational sources. Historical management studies do not establish future results.
              </p>
            </details>
          </div>
          <OptionsChat plan={plan} scenario={scenario} />
        </div>
      </div>
    </div>
  );
}
