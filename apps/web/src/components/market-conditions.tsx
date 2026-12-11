"use client";

import { useEffect, useState } from "react";
import { assets, periodLabel, type MarketConditions, type Period } from "@/lib/market-conditions";
import { marketNames } from "@/lib/macro-history";
import { useApi } from "@/lib/use-api";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { HelpHint } from "./ui/tooltip";

function useConditions(period: Period) {
  const state = useApi<MarketConditions>(`/api/markets/macro-history?series=${period}`);
  const { refresh } = state;
  useEffect(() => {
    const timer = window.setInterval(
      () => {
        if (!document.hidden) refresh();
      },
      period === "daily" ? 15 * 60_000 : 60_000,
    );
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [period, refresh]);
  return state;
}

function FeedStatus({ state }: { state: ReturnType<typeof useConditions> }) {
  return (
    <p role="status" className="text-sm text-muted-foreground">
      {state.error ? (
        <>
          Market prices unavailable.{" "}
          <button className="underline" onClick={state.refresh}>
            Retry
          </button>
        </>
      ) : (
        "Checking completed prices…"
      )}
    </p>
  );
}

export function FearCard() {
  const state = useConditions("daily");
  const score = state.data?.fear;
  const vix = state.data?.vix;
  return (
    <Card className="h-full">
      <CardHeader className="flex-row items-center gap-1">
        <CardTitle>Market fear</CardTitle>
        <HelpHint heading="US equity fear blend">
          Half the score comes from VIX (12 or below = calm; 32 or above = stressed). The other half
          measures how consistently the Nasdaq-100 fell over 10 sessions. Both inputs must end on
          the same session.
        </HelpHint>
      </CardHeader>
      <CardContent className="space-y-3">
        {!state.data ? (
          <FeedStatus state={state} />
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <strong className="tnum text-3xl">
                {score ?? "—"}
                <span className="text-sm font-normal text-muted-foreground"> / 100</span>
              </strong>
              <Badge variant={score != null && score >= 65 ? "loss" : "secondary"}>
                {score == null
                  ? "Unavailable"
                  : score >= 65
                    ? "Elevated fear"
                    : score <= 35
                      ? "Low fear"
                      : "Mixed"}
              </Badge>
            </div>
            {score != null && (
              <div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-muted"
                  role="meter"
                  aria-label="US equity fear blend"
                  aria-valuenow={score}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-brand" style={{ width: `${score}%` }} />
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                  <span>Calm</span>
                  <span>Fearful</span>
                </div>
              </div>
            )}
            <p className="border-t pt-2 text-sm">
              <strong>VIX {vix?.value.toFixed(2) ?? "unavailable"}</strong>
              <span className="text-muted-foreground">{vix && ` · ${vix.date}`}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              Journal estimate of US equity fear · VIX and Nasdaq-100 closes via Yahoo Finance.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function asOf(timestamp: string) {
  return timestamp.replace("T", " ").replace(":00.000Z", " UTC");
}

export function RegimeCard({
  onLog,
  className,
}: {
  onLog?: (note: string) => void;
  className?: string;
}) {
  const [period, setPeriod] = useState<Period>("daily");
  const state = useConditions(period);
  const markets = state.data?.markets;
  const sideways = assets.filter((key) => markets?.[key]?.regime === "Sideways");
  const maxVolatility = Math.max(...assets.map((key) => markets?.[key]?.volatility ?? 0));
  const note = sideways
    .map((key) => `${marketNames[key]} (${asOf(markets![key]!.asOf)})`)
    .join(", ");
  const decision = `Sit out trend trades · ${periodLabel[period]} sideways: ${note}.`;
  const [logged, setLogged] = useState("");
  return (
    <Card className={className}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <CardTitle>Market regimes</CardTitle>
          <HelpHint heading="Trend or chop?">
            The direction gauge compares net movement with the total distance traveled by log
            prices. Below 35% in either direction is sideways. Volatility is the sample standard
            deviation of returns per session or half hour.
          </HelpHint>
        </div>
        <div className="flex gap-1" role="group" aria-label="Market regime window">
          {(["daily", "intraday"] as const).map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={period === p ? "secondary" : "ghost"}
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
            >
              {periodLabel[p]}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {!markets ? (
          <FeedStatus state={state} />
        ) : (
          <>
            <div className="@container">
              <div className="grid gap-3 @md:grid-cols-3">
                {assets.map((key) => {
                  const m = markets[key];
                  return (
                    <div key={key} className="min-w-0 space-y-2 rounded-lg border p-3">
                      <h3 className="text-sm font-semibold">
                        {key === "tech" ? "US tech · Nasdaq-100" : marketNames[key]}
                      </h3>
                      {m ? (
                        <>
                          <Badge
                            variant={
                              m.regime === "Uptrend"
                                ? "profit"
                                : m.regime === "Downtrend"
                                  ? "loss"
                                  : "secondary"
                            }
                          >
                            {m.regime}
                          </Badge>
                          <div
                            className="relative h-1.5 rounded-full bg-muted"
                            role="meter"
                            aria-label={`${marketNames[key]} direction`}
                            aria-valuemin={-100}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(100 * m.efficiency)}
                            aria-valuetext={`${m.regime}, ${Math.round(100 * Math.abs(m.efficiency))}% directional efficiency`}
                          >
                            <span className="absolute left-1/2 top-1/2 h-3 w-px -translate-y-1/2 bg-muted-foreground/50" />
                            <span
                              className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand"
                              style={{ left: `${50 + 50 * m.efficiency}%` }}
                            />
                          </div>
                          <p className="text-xs">
                            <strong className="tnum">{m.volatility.toFixed(2)}%</strong> volatility
                            / {period === "daily" ? "session" : "30 min"}
                          </p>
                          <div aria-hidden className="h-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full bg-muted-foreground"
                              style={{
                                width: `${maxVolatility ? (100 * m.volatility) / maxVolatility : 0}%`,
                              }}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">Through {asOf(m.asOf)}</p>
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Insufficient recent{" "}
                          {period === "daily" ? "daily closes" : "consecutive half-hour closes"}.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {sideways.length > 0 && (
              <div
                role="status"
                className="space-y-1 rounded-md border-l-2 border-brand bg-muted/50 px-3 py-2 text-sm"
              >
                <p className="font-semibold">
                  Sit out trend trades: {sideways.map((key) => marketNames[key]).join(", ")}
                </p>
                <p className="text-muted-foreground">
                  Price is ranging over the last {periodLabel[period].toLowerCase()}. Wait for
                  direction before using a trend setup.
                </p>
                {onLog && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={logged === decision}
                    onClick={() => {
                      onLog(decision);
                      setLogged(decision);
                    }}
                  >
                    {logged === decision ? "Added to day note" : "Log sit-out decision"}
                  </Button>
                )}
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Yahoo Finance ·{" "}
              {period === "daily"
                ? "Completed daily closes through the previous UTC day."
                : "Completed 30-minute bars; gaps and session breaks are excluded."}{" "}
              Volatility bars compare the available markets. Independent of journal filters.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
