"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MacroSummary, releaseTime, releaseUrl, useMacroWatch } from "@/components/macro-watch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { channels, guideFor, guides } from "@/lib/macro-guides";
import { MacroReleaseCharts } from "@/components/macro-release-charts";
import { expectedChange } from "@/lib/macro-history";

export default function MacroNewsPage() {
  return (
    <Suspense fallback={<p className="p-4">Loading macro news…</p>}>
      <NewsDesk />
    </Suspense>
  );
}

const sourceLink = "underline underline-offset-2 hover:text-foreground";

function NewsDesk() {
  const watch = useMacroWatch();
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("event");
  const topic = params.get("guide");
  const event = topic
    ? undefined
    : id
      ? watch.allEvents?.find((e) => e.id === id)
      : (watch.featured ?? watch.allEvents?.at(-1));
  const guide = topic
    ? guides.find((g) => g.title === topic)
    : event
      ? guideFor(event.title)
      : undefined;
  const channel = guide && channels[guide.channel];
  const change =
    event && expectedChange(event.previous, event.forecast, event.title === "Federal Funds Rate");
  const surprise =
    event?.actual &&
    expectedChange(event.forecast, event.actual, event.title === "Federal Funds Rate");
  return (
    <>
      <header className="border-b px-4 py-3">
        <h1 className="text-base font-semibold">Macro news</h1>
      </header>
      <div className="space-y-4 p-4">
        <div className="rounded-lg border bg-card p-4">
          <MacroSummary watch={watch} />
          {watch.error && (
            <button className={`${sourceLink} mt-2 text-sm`} onClick={watch.refresh}>
              Retry calendar
            </button>
          )}
        </div>
        <div className="grid items-start gap-4 md:grid-cols-[minmax(13rem,1fr)_minmax(0,2.4fr)]">
          <Card>
            <CardHeader>
              <CardTitle>This week’s schedule</CardTitle>
              <p className="text-xs text-muted-foreground">
                All US impact levels · {watch.timeZone}
              </p>
            </CardHeader>
            <CardContent>
              <div className="max-h-96 space-y-1 overflow-y-auto xl:max-h-[36rem]">
                {watch.allEvents?.map((e) => (
                  <Link
                    key={e.id}
                    href={`${releaseUrl(e)}#release-guide`}
                    aria-current={e.id === event?.id ? "true" : undefined}
                    className={`block rounded-md border-l-2 px-3 py-2 hover:bg-accent ${e.id === event?.id ? "border-brand bg-accent" : "border-border"}`}
                  >
                    <span className="block text-xs text-muted-foreground">
                      {releaseTime(e.at, watch.timeZone)} ·{" "}
                      {e.at <= watch.now ? "Past" : "Upcoming"}
                    </span>
                    <span className="text-sm font-medium">{e.title}</span>{" "}
                    <Badge variant={e.impact === "High" ? "loss" : "outline"}>{e.impact}</Badge>
                    {e.actual && (
                      <span className="block text-xs tabular-nums text-brand">
                        Actual: {e.actual}
                      </span>
                    )}
                  </Link>
                ))}
                {!watch.allEvents?.length && (
                  <p className="text-sm text-muted-foreground">
                    {watch.error
                      ? "Schedule unavailable. Indicator guides are still available."
                      : watch.events
                        ? "No qualifying events listed."
                        : "Loading events…"}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
          <Card id="release-guide" className="scroll-mt-16">
            <CardHeader>
              <label className="space-y-1 text-xs text-muted-foreground">
                <span>Browse indicator guides</span>
                <select
                  className="block w-full rounded-md border bg-background p-2 text-sm text-foreground"
                  value={guide?.title ?? ""}
                  onChange={(e) =>
                    router.push(
                      `/macro-news?guide=${encodeURIComponent(e.target.value)}#release-guide`,
                    )
                  }
                >
                  <option value="" disabled>
                    Select an indicator
                  </option>
                  {guides.map((g) => (
                    <option key={g.title}>{g.title}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-2 pt-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {event ? "Selected release" : "Indicator guide"}{" "}
                {event && (
                  <Badge variant={event.impact === "High" ? "loss" : "secondary"}>
                    {event.impact} impact
                  </Badge>
                )}
              </div>
              <h2 className="text-2xl font-semibold tracking-tight">
                {event?.title ?? guide?.title ?? "How to read a release"}
              </h2>
              {event && (
                <p className="text-sm text-muted-foreground">
                  {releaseTime(event.at, watch.timeZone)}
                </p>
              )}
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              {event &&
                (event.previous || event.forecast || event.actual ? (
                  <dl className="grid grid-cols-2 gap-px rounded-lg border bg-muted/25 sm:grid-cols-4">
                    {[
                      ["Previous", event.previous],
                      ["Forecast", event.forecast],
                      [
                        "Actual",
                        event.actual ?? (event.at > watch.now ? "Pending" : "Unavailable"),
                      ],
                      event.actual ? ["Actual − forecast", surprise] : ["Expected change", change],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0 px-2 py-3 sm:px-4">
                        <dt className="text-xs text-muted-foreground">{label}</dt>
                        <dd
                          className={`mt-1 break-words font-semibold tabular-nums ${label === "Actual" && !event.actual ? "text-sm text-muted-foreground" : "text-lg sm:text-2xl"} ${label === "Actual" && event.actual ? "text-brand" : ""}`}
                        >
                          {value || "—"}
                        </dd>
                        {label === "Actual" && event.actualSource && (
                          <dd className="text-xs text-muted-foreground">
                            via {event.actualSource}
                          </dd>
                        )}
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No numerical reading is available for this event.
                  </p>
                ))}
              {(event || guide) && (
                <MacroReleaseCharts
                  key={event?.id ?? guide?.title}
                  title={event?.title ?? guide!.title}
                  at={event?.at}
                />
              )}
              {id && !event && watch.events && (
                <p>This release is no longer listed in the current week.</p>
              )}
              <p>
                {guide?.meaning ??
                  (event
                    ? "This event has no indicator-specific guide yet. Check the original remarks or release before assigning a direction."
                    : "Start with what the market expected. Compare the release with the forecast, then check revisions to the previous reading. An increase can still be a downside surprise.")}
              </p>
              {channel && (
                <>
                  <h3 className="font-semibold">How could markets react?</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {channel.cases.map((label, i) => (
                      <section key={label} className="space-y-3 rounded-md border p-3">
                        <h4 className="font-semibold">{label}</h4>
                        {["Gold", "Bitcoin", "US tech · Nasdaq-100"].map((asset, j) => (
                          <p key={asset}>
                            <strong className="block text-xs text-brand">{asset}</strong>
                            {channel.assets[j]![i]}
                          </p>
                        ))}
                      </section>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    An in-line result may move prices little. Revisions, positioning and other
                    releases at the same time can outweigh the headline.{" "}
                    <a className={sourceLink} href={guide.source} target="_blank" rel="noreferrer">
                      Read the original source ↗
                    </a>
                  </p>
                </>
              )}
              {!channel && (
                <p className="text-muted-foreground">
                  Watch real Treasury yields and the dollar for gold, leverage and risk appetite for
                  Bitcoin, and the balance between yields and earnings expectations for US tech.
                  Choose a guide above for specific scenarios.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        <footer className="space-y-2 text-xs text-muted-foreground">
          <p>
            Schedule and impact ratings:{" "}
            <a
              className={sourceLink}
              href="https://www.forexfactory.com/calendar"
              target="_blank"
              rel="noreferrer"
            >
              Forex Factory
            </a>
            . Actual readings are checked every minute against the{" "}
            <a
              className={sourceLink}
              href="https://www.tradingview.com/economic-calendar/"
              target="_blank"
              rel="noreferrer"
            >
              TradingView economic calendar
            </a>
            . For unscheduled news, see{" "}
            <Link className={sourceLink} href="/markets?view=news">
              market headlines
            </Link>
            .
          </p>
          <p>
            Research behind the scenarios:{" "}
            <a
              className={sourceLink}
              href="https://www.chicagofed.org/publications/chicago-fed-letter/2021/464"
            >
              gold and real rates
            </a>{" "}
            ·{" "}
            <a
              className={sourceLink}
              href="https://www.newyorkfed.org/research/staff_reports/sr1052"
            >
              Bitcoin’s uneven macro response
            </a>{" "}
            ·{" "}
            <a
              className={sourceLink}
              href="https://www.frbsf.org/research-and-insights/data-and-indicators/us-monetary-policy-event-study-database/"
            >
              FOMC surprises and asset prices
            </a>
            .
          </p>
        </footer>
      </div>
    </>
  );
}
