"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import {
  analyze,
  factors,
  keys,
  offset,
  pearson,
  signed,
  type Factor,
  type Month,
  type ResearchData,
  type View,
} from "@/lib/gold-dashboard";

const views = {
  levels: "Price and money levels",
  yoy: "Growth vs gold’s annual return",
  forward: "Growth vs subsequent gold return",
};
const fields = {
  date: "Month",
  gold: "Gold USD/oz",
  china: "China M2 CNY tn",
  chinaGrowth: "China M2 YoY %",
  us: "US M2 USD tn",
  g4: "Four-economy M2 USD tn",
  yield2: "US 2Y %",
  official: "PBOC holdings tonnes",
  euro: "Euro area M2 EUR tn",
  japan: "Japan M2 JPY tn",
  cnyPerUsd: "CNY per USD",
  usdPerEur: "USD per EUR",
  jpyPerUsd: "JPY per USD",
};
const columns = Object.keys(fields) as (keyof Month)[];
const fmt = (n: unknown) =>
  typeof n === "number" ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—";
const tip = { background: "var(--card)", borderColor: "var(--border)", borderRadius: 6 };

function downloadCsv(rows: Month[]) {
  const csv = [
    Object.values(fields).join(","),
    ...rows.map((r) => columns.map((k) => r[k] ?? "").join(",")),
  ].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "gold-research-monthly.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function GoldDashboard({ seed }: { seed: ResearchData }) {
  const [data, setData] = useState(seed);
  const [status, setStatus] = useState("Bundled download");
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [from, setFrom] = useState("2008-01");
  const [end, setEnd] = useState("");
  const [view, setView] = useState<View>("forward");
  const [factor, setFactor] = useState<Factor>("china");
  const [h, setH] = useState(3);
  useEffect(() => {
    const abort = new AbortController();
    setBusy(true);
    (async () => {
      const res = await fetch("/api/research/gold", {
        method: attempt ? "POST" : "GET",
        cache: "no-store",
        signal: abort.signal,
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error ?? "Source unavailable");
      if (!abort.signal.aborted) {
        setData(body.dataset);
        setStatus(body.status);
      }
    })()
      .catch((e) => {
        if (!abort.signal.aborted)
          setStatus(`Refresh failed; retaining displayed download. ${e.message}`);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [attempt]);
  const to = end || data.rows.at(-1)!.date;
  const invalidRange = from > to;
  const raw = data.rows.filter((r) => r.date >= from && r.date <= to);
  const result = analyze(data.rows, from, to, view, h);
  const levels = analyze(data.rows, from, to, "levels", h);
  const concurrent = analyze(data.rows, from, to, "yoy", 0);
  const forward = analyze(data.rows, from, to, "forward", h);
  const cn = forward.rank.find((p) => p.key === "china")!.r;
  const lead = result.rank[0]!;
  const strongest = [...result.rank]
    .filter((p) => p.r != null)
    .sort((a, b) => Math.abs(b.r!) - Math.abs(a.r!))[0];
  const points = result.points.map((p, i, all) => ({
    date: p.date,
    price: view === "levels" ? (p.gold / all[0]!.gold) * 100 : p.gold,
    signal:
      view === "levels"
        ? all[0]![factor] === 0
          ? null
          : (p[factor] / all[0]![factor]) * 100
        : p[factor],
    signalDate: p.signalDate,
  }));
  const lookup = new Map(data.rows.map((r) => [r.date, r]));
  const demand = raw.flatMap((r) => {
    const prev = lookup.get(offset(r.date, -1));
    if (!r.gold || r.official == null || prev?.official == null || !prev.gold) return [];
    return [
      {
        date: r.date,
        gold: r.gold,
        tonnes: r.official - prev.official,
        ret: 100 * (r.gold / prev.gold - 1),
      },
    ];
  });
  const dr = pearson(demand.map((p) => [p.tonnes, p.ret]));
  const sample = (p: { date: string }[]) =>
    p.length ? `${p[0]!.date} – ${p.at(-1)!.date} · ${p.length} months` : "No overlapping months";
  return (
    <section className="space-y-5">
      <div className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Monthly evidence dashboard</h2>
            <p role="status" className="text-xs text-muted-foreground">
              {busy ? "Checking source data…" : status} · Download dated{" "}
              {data.downloaded.slice(0, 10)} UTC
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy} onClick={() => setAttempt((a) => a + 1)}>
              Refresh sources
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!raw.length}
              onClick={() => downloadCsv(raw)}
            >
              Download CSV
            </Button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.7fr_1fr] [&>label]:min-w-0">
          <label>
            From
            <input
              type="month"
              aria-label="From month"
              max={to}
              aria-invalid={invalidRange}
              className="block w-full min-w-0 rounded border bg-background p-1.5"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            Through
            <input
              type="month"
              aria-label="Through month"
              min={from || undefined}
              aria-invalid={invalidRange}
              className="block w-full min-w-0 rounded border bg-background p-1.5"
              value={to}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            Comparison
            <OptionSelect
              aria-label="Comparison"
              value={view}
              onValueChange={(v) => setView(v as View)}
            >
              {Object.entries(views).map(([v, n]) => (
                <option key={v} value={v}>
                  {n}
                </option>
              ))}
            </OptionSelect>
          </label>
          <label>
            Lead / horizon
            <OptionSelect
              aria-label="Lead in months"
              value={String(h)}
              onValueChange={(v) => setH(+v)}
            >
              {[1, 2, 3, 6, 12].map((n) => (
                <option key={n} value={n}>
                  {n} months
                </option>
              ))}
            </OptionSelect>
          </label>
        </div>
      </div>
      {invalidRange ? (
        <p role="alert" className="rounded-lg border p-4 text-sm">
          The start month is after the end month. Change either date to see results.
        </p>
      ) : (
        <>
          <div
            aria-live="polite"
            className="space-y-2 rounded-lg border-l-4 border-brand bg-accent/50 p-4"
          >
            <h3 className="font-semibold">
              Verdict ·{" "}
              {cn == null
                ? "Insufficient evidence"
                : Math.abs(cn) < 0.3
                  ? "Watch China; don’t time a gold trade from M2 alone"
                  : cn > 0
                    ? "Investigate the positive lead before trading"
                    : "The selected period runs against the bullish thesis"}
            </h3>
            <p className="text-sm">
              China’s money growth vs the following {h}-month gold return:{" "}
              <strong>{signed(cn)}</strong> ({forward.points.length} matched months).{" "}
              {cn == null
                ? "Extend the date range."
                : Math.abs(cn) < 0.3
                  ? "This weak linear relationship offers little support for acting on the video’s countdown."
                  : "Repeat this test on a different period and track a forecast on unseen data."}
            </p>
            {lead.r != null && (
              <p className="text-sm">
                Closest to <strong>+1</strong> in “{views[view]}”:{" "}
                <strong>
                  {factors[lead.key]} vs gold ({signed(lead.r)})
                </strong>
                .{" "}
                {strongest && strongest.key !== lead.key && (
                  <>
                    Largest relationship in either direction: {factors[strongest.key]} (
                    {signed(strongest.r)}).
                  </>
                )}
              </p>
            )}
          </div>
          <div className="rounded-lg border bg-card p-4">
            <h3 className="font-semibold">Which series is most closely related to gold?</h3>
            <p className="my-1 text-sm text-muted-foreground">
              +1 means perfectly together; −1 means perfectly opposite; near zero means little
              linear relationship. Ranked by the selected comparison. At least 12 paired
              observations required.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full whitespace-nowrap text-left text-sm">
                <thead>
                  <tr>
                    {[
                      "Gold paired with",
                      "Selected r",
                      "Same-month levels",
                      "Same-month changes",
                      "Following return",
                    ].map((s) => (
                      <th key={s} className="p-2">
                        {s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rank.map(({ key, r }) => (
                    <tr key={key} className="border-t">
                      <th className="p-2 font-medium">{factors[key]}</th>
                      <td className="p-2 font-mono">{signed(r)}</td>
                      <td className="p-2 font-mono">
                        {signed(levels.rank.find((x) => x.key === key)!.r)}
                      </td>
                      <td className="p-2 font-mono">
                        {signed(concurrent.rank.find((x) => x.key === key)!.r)}
                      </td>
                      <td className="p-2 font-mono">
                        {signed(forward.rank.find((x) => x.key === key)!.r)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-muted-foreground">
              Selected: {sample(result.points)}. Levels: {levels.points.length} months. Following
              return: {forward.points.length}. Every factor in a column uses exactly the same
              outcome months.
            </p>
          </div>
          <div className="rounded-lg border bg-card p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">{views[view]}</h3>
              <OptionSelect
                aria-label="Chart factor"
                value={factor}
                onValueChange={(v) => setFactor(v as Factor)}
              >
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {factors[k]}
                  </option>
                ))}
              </OptionSelect>
            </div>
            <p className="mb-3 text-sm text-muted-foreground">
              {view === "levels"
                ? "Both series are indexed to 100 in the first displayed month; the level correlation always uses contemporaneous observations."
                : `At each outcome month, gold’s ${view === "yoy" ? "12-month" : `${h}-month`} return (%) is compared with ${factors[factor]}’s annual change ${h} months earlier (${factor === "yield2" ? "percentage points" : "%"}).`}
            </p>
            {points.length ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={points}>
                    <CartesianGrid vertical={false} stroke="var(--gridline)" />
                    <XAxis dataKey="date" minTickGap={45} />
                    <YAxis width={48} domain={["auto", "auto"]} />
                    <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={tip} />
                    <Legend />
                    <Line
                      dataKey="price"
                      name="Gold"
                      stroke="var(--series-4)"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      dataKey="signal"
                      name={factors[factor]}
                      stroke="var(--series-1)"
                      strokeDasharray="5 3"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p>No matched dates. Widen the selected window.</p>
            )}
          </div>
          <div className="rounded-lg border bg-card p-4">
            <h3 className="font-semibold">Official buying vs the gold price</h3>
            <p className="my-2 text-sm text-muted-foreground">
              Bars: monthly change in China’s reported reserves, tonnes (left). Line: gold, USD/oz
              (right). Purchases vs same-month gold <em>return</em>: r = {signed(dr)} ·{" "}
              {sample(demand)}. Reserve changes are a proxy for official buying, not jewellery or
              ETF demand.
            </p>
            {demand.length ? (
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={demand}>
                    <XAxis dataKey="date" minTickGap={40} />
                    <YAxis yAxisId="t" width={42} />
                    <YAxis yAxisId="g" orientation="right" width={56} />
                    <Tooltip formatter={(v) => fmt(Number(v))} contentStyle={tip} />
                    <Legend />
                    <Bar
                      yAxisId="t"
                      dataKey="tonnes"
                      name="Reserve change (t)"
                      fill="var(--series-1)"
                      isAnimationActive={false}
                    />
                    <Line
                      yAxisId="g"
                      dataKey="gold"
                      name="Gold (USD/oz)"
                      stroke="var(--series-4)"
                      dot={false}
                      strokeWidth={2}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p>No reserve observations in this window.</p>
            )}
          </div>
          <details className="rounded-lg border p-4">
            <summary className="cursor-pointer font-semibold">
              Inspect monthly data ({raw.length} rows)
            </summary>
            <div className="mt-3 max-h-80 overflow-auto">
              <table className="whitespace-nowrap text-right text-xs">
                <thead className="sticky top-0 bg-card">
                  <tr>
                    {columns.map((k) => (
                      <th key={k} className="p-2">
                        {fields[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...raw].reverse().map((r) => (
                    <tr key={r.date} className="border-t">
                      {columns.map((k) => (
                        <td key={k} className="p-2">
                          {k === "date" ? r.date : fmt(r[k])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
      <details className="rounded-lg border p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Sources, calculations and limits</summary>
        <ul className="my-3 list-disc space-y-1 pl-5">
          {data.sources.map((s) => (
            <li key={s.name}>
              <a className="underline" href={s.url}>
                {s.name}
              </a>{" "}
              · latest available field {s.latest}
            </li>
          ))}
        </ul>
        <p>
          Four-economy broad money = US + China + euro area + Japan M2 converted at monthly average
          FX rates. It is a proxy, not the world total. National definitions, seasonal adjustments
          and observation conventions differ. Levels can correlate simply because both rise over
          time. Changes use reported China M2 YoY, calculated US and four-economy M2 YoY, and the
          12-month change in the Treasury yield. Source months are not publication dates.
          Overlapping returns and choosing lags after seeing data make this an exploratory test, not
          a trading backtest.
        </p>
        <p className="mt-2">
          Freshness is based on observation months, not the download date. Blanks are missing, never
          zero-filled. The four-economy ranking requires more common history than the archived
          China-only study. Wholesale withdrawals and ETF tonnage below are dated research exhibits.
        </p>
      </details>
    </section>
  );
}
