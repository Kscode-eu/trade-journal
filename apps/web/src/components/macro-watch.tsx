"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Radio } from "lucide-react";
import {
  calendarWeek,
  featuredRelease,
  impactRank,
  type MacroCalendar,
  type MacroEvent,
} from "@/lib/macro-calendar";
import { useApi } from "@/lib/use-api";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { useWorkspace } from "./workspace-provider";

export function useMacroWatch() {
  const {
    preferences: { impact },
  } = useWorkspace();
  const { data, error, refresh } = useApi<MacroCalendar>("/api/markets/macro-calendar");
  const { data: settings } = useApi<{ timeZone: string }>("/api/settings");
  const [now, setNow] = useState(0);
  useEffect(() => {
    setNow(Date.now());
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    const poll = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      clearInterval(clock);
      clearInterval(poll);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);
  const stale = Boolean(now && data && data.week !== calendarWeek(now));
  const allEvents = stale ? undefined : data?.events;
  const events = allEvents?.filter((e) => impactRank[e.impact] >= impactRank[impact]);
  return {
    now,
    events,
    allEvents,
    impactLabel:
      impact === "High"
        ? "high impact only"
        : impact === "Medium"
          ? "medium/high impact"
          : "all impact levels",
    featured: events && now ? featuredRelease(events, now) : undefined,
    timeZone: settings?.timeZone ?? "UTC",
    error: stale ? "This week’s schedule could not be verified." : error,
    refresh,
  };
}

export const releaseUrl = (event?: MacroEvent) =>
  event ? `/macro-news?event=${encodeURIComponent(event.id)}` : "/macro-news";

export function releaseTime(at: number, timeZone: string) {
  return new Date(at).toLocaleString("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

function countdown(ms: number) {
  const sec = Math.ceil(ms / 1000);
  const hours = Math.floor(sec / 3600);
  return `${hours}h ${String(Math.floor(sec / 60) % 60).padStart(2, "0")}m ${String(sec % 60).padStart(2, "0")}s`;
}

export function MacroSummary({
  watch,
  embedded,
}: {
  watch: ReturnType<typeof useMacroWatch>;
  embedded?: boolean;
}) {
  const { events, now, featured: event, error, timeZone } = watch;
  const day = new Intl.DateTimeFormat("en-CA", { timeZone });
  const today = events?.filter((e) => day.format(e.at) === day.format(now)).length;
  const simultaneous = event ? events!.filter((e) => e.at === event.at).length - 1 : 0;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {!embedded && (
          <>
            <Radio className="size-4 text-brand" aria-hidden />
            <span className="font-semibold uppercase tracking-wide">Macro news</span>
          </>
        )}
        {event && (
          <Badge variant={event.impact === "High" ? "loss" : "secondary"}>
            {event.impact} impact
          </Badge>
        )}
        {events && now > 0 && (
          <span className="text-muted-foreground">
            {today ? `${today} scheduled today` : "None scheduled today"} · US {watch.impactLabel}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <p className="font-semibold">
            {error
              ? "Schedule unavailable"
              : !events || !now
                ? "Checking this week’s schedule…"
                : event
                  ? `${event.title}${simultaneous ? ` +${simultaneous} more` : ""}`
                  : `No more US events this week for your filter: ${watch.impactLabel}`}
          </p>
          <p className="text-xs text-muted-foreground">
            {error ||
              (event ? releaseTime(event.at, timeZone) : "Scheduled releases · Forex Factory")}
            {event?.actual &&
              ` · Actual ${event.actual}${event.forecast ? ` vs forecast ${event.forecast}` : ""}`}
          </p>
        </div>
        {event && (
          <span className="text-sm font-medium tabular-nums">
            {now >= event.at ? "At release time · last 5 min" : `In ${countdown(event.at - now)}`}
          </span>
        )}
      </div>
    </div>
  );
}

export function MacroDashboardCard() {
  const watch = useMacroWatch();
  return (
    <Link
      href={releaseUrl(watch.featured)}
      className="block h-full rounded-xl focus-visible:outline-brand"
    >
      <Card className="h-full transition-colors hover:border-brand">
        <CardHeader>
          <CardTitle>Macro news</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <MacroSummary watch={watch} embedded />
          <span className="inline-flex items-center gap-1 text-xs text-brand">
            View schedule & market impact <ArrowRight className="size-3" aria-hidden />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}
