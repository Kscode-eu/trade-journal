"use client";

import { memo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  dayMs,
  indicatorSeries,
  marketNames,
  marketWindow,
  series,
  type MarketHistory,
  type MarketKey,
  type Observation,
  type PlotRow,
  type SeriesId,
} from "@/lib/macro-history";
import { useApi } from "@/lib/use-api";
import { ChartFrame } from "./charts/chart-frame";
import { tooltipStyle, useVizTokens } from "./charts/tokens";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

function Plot({
  rows,
  unit,
  step,
  release,
}: {
  rows: PlotRow[];
  unit: string;
  step?: boolean;
  release?: string;
}) {
  const t = useVizTokens();
  if (!t) return <div className="h-48" />;
  const keys = Object.keys(marketNames) as MarketKey[];
  return (
    <ChartFrame height={184}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ left: 0, right: 12, top: 16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={t.gridline} />
          <XAxis
            dataKey="date"
            tickLine={false}
            minTickGap={30}
            tick={{ fontSize: 10, fill: t.inkMuted }}
            tickFormatter={(v) => String(v).slice(release ? 5 : 0, release ? 10 : 7)}
          />
          <YAxis
            domain={["auto", "auto"]}
            width={54}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 10, fill: t.inkMuted }}
            tickFormatter={(v) => `${Number(Number(v).toFixed(2))}${unit}`}
          />
          <Tooltip
            contentStyle={tooltipStyle(t)}
            formatter={(v) =>
              `${Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit}`
            }
          />
          {release && (
            <ReferenceLine
              x={release}
              stroke={t.inkMuted}
              strokeDasharray="4 3"
              label={{
                value: "Release day",
                fill: t.inkMuted,
                fontSize: 11,
                position: "insideTopRight",
              }}
            />
          )}
          {release ? (
            keys.map((k, i) => (
              <Line
                key={k}
                name={marketNames[k]}
                dataKey={k}
                stroke={t.series[i]}
                dot={{ r: 2 }}
                connectNulls
                strokeWidth={2}
                isAnimationActive={false}
              />
            ))
          ) : (
            <Line
              name="Observed"
              type={step ? "stepAfter" : "linear"}
              dataKey="value"
              stroke={t.brand}
              strokeWidth={2.5}
              dot={rows.length < 36 ? { r: 2 } : false}
              isAnimationActive={false}
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

function History({ id }: { id: SeriesId }) {
  const { data, error, refresh } = useApi<Observation[]>(`/api/markets/macro-history?series=${id}`);
  const [days, setDays] = useState(365);
  const latest = data?.at(-1);
  const [name, unit] = series[id];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="font-medium">{name}</h3>
          {latest && (
            <p className="text-xs text-muted-foreground">
              <strong className="mr-1 text-base tabular-nums text-foreground">
                {latest.value.toFixed(2)}
                {unit}
              </strong>{" "}
              as of {latest.date}
            </p>
          )}
        </div>
        <div aria-label="History range" className="flex gap-1">
          {[
            [183, "6M"],
            [365, "1Y"],
            [730, "2Y"],
          ].map(([n, label]) => (
            <button
              key={n}
              aria-pressed={days === n}
              className={`rounded px-2 py-1 text-xs ${days === n ? "bg-secondary font-medium" : "text-muted-foreground"}`}
              onClick={() => setDays(Number(n))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {data && latest ? (
        <Plot
          rows={data.filter((p) => Date.parse(p.date) >= Date.parse(latest.date) - days * dayMs)}
          unit={unit}
          step={id === "DFEDTARU"}
        />
      ) : (
        <p className="py-7 text-muted-foreground" role="status">
          {error ? (
            <>
              {error}{" "}
              <button className="underline" onClick={refresh}>
                Retry
              </button>
            </>
          ) : (
            "Loading observations…"
          )}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        <a
          className="underline"
          href={`https://fred.stlouisfed.org/series/${id}`}
          target="_blank"
          rel="noreferrer"
        >
          FRED · {id}
        </a>{" "}
        · Observation dates. Historical readings may be revised; they are not past forecasts.
      </p>
    </div>
  );
}

function MarketWindow({ day }: { day: string }) {
  const { data, error, refresh } = useApi<MarketHistory>(
    "/api/markets/macro-history?series=markets",
  );
  const rows = data && marketWindow(data, day);
  const keys = Object.keys(marketNames) as MarketKey[];
  const t = useVizTokens();
  return (
    <div className="space-y-2">
      <h3 className="font-medium">
        Daily closes around {day}{" "}
        <span className="text-xs text-muted-foreground">· US release date</span>
      </h3>
      {rows?.some((r) => keys.some((k) => r[k] != null)) ? (
        <>
          <div className="flex flex-wrap gap-3 text-xs">
            {keys.map((k, i) => (
              <span key={k}>
                <span style={{ color: t?.series[i] }}>●</span> {marketNames[k]}
                {rows.some((r) => r[k] != null) ? "" : " · unavailable"}
              </span>
            ))}
          </div>
          <Plot rows={rows} unit="%" release={day} />
        </>
      ) : (
        <p className="py-7 text-muted-foreground" role="status">
          {error ? (
            <>
              {error}{" "}
              <button className="underline" onClick={refresh}>
                Retry
              </button>
            </>
          ) : rows ? (
            "No completed closes available near this release."
          ) : (
            "Loading market closes…"
          )}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Yahoo Finance · Each line is relative to its last available close before release day. Gold
        uses the GLD ETF. Only completed days are shown; daily moves include other news.
      </p>
    </div>
  );
}

export const MacroReleaseCharts = memo(function MacroReleaseCharts({
  title,
  at,
}: {
  title: string;
  at?: number;
}) {
  const id = indicatorSeries(title);
  const day = at
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(at)
    : undefined;
  if (!id && !day) return null;
  return (
    <Tabs
      defaultValue={id ? "history" : "markets"}
      className="min-w-0 rounded-lg border bg-background/40 p-3"
    >
      <TabsList aria-label="Release charts">
        {id && <TabsTrigger value="history">Indicator history</TabsTrigger>}
        {day && <TabsTrigger value="markets">Market comparison</TabsTrigger>}
      </TabsList>
      {id && (
        <TabsContent value="history">
          <History id={id} />
        </TabsContent>
      )}
      {day && (
        <TabsContent value="markets">
          <MarketWindow day={day} />
        </TabsContent>
      )}
    </Tabs>
  );
});
