// Offline rebuild: node apps/web/scripts/gold-china-exhibits.mjs
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { init } from "echarts";

const dir = new URL("../public/research/gold-china/", import.meta.url);
function csv(name) {
  return readFileSync(new URL(name, dir), "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((row) => row.split(","));
}
const months = csv("monthly.csv").map(([date, gold, m2, growth]) => ({
  date,
  gold: +gold,
  m2: +m2,
  growth: +growth,
}));
months.forEach(({ date, ...values }, i) => {
  const m = new Date(Date.UTC(2008, i, 1)).toISOString().slice(0, 7);
  assert.equal(date, m);
  assert(Object.values(values).every(Number.isFinite));
});
const change = (a, b) => 100 * (a / b - 1);
function correlation(pairs) {
  const mean = (col) => pairs.reduce((sum, pair) => sum + pair[col], 0) / pairs.length;
  const x = mean(0),
    y = mean(1);
  let xx = 0,
    xy = 0,
    yy = 0;
  for (const [a, b] of pairs) {
    xx += (a - x) ** 2;
    xy += (a - x) * (b - y);
    yy += (b - y) ** 2;
  }
  return xy / Math.sqrt(xx * yy);
}
const observations = months.slice(12).map((m, j) => ({
  ...m,
  i: j + 12,
  goldYoY: change(m.gold, months[j].gold),
}));
const groups = [
  ["Full sample", observations],
  ["2009–19", observations.filter((p) => p.date < "2020")],
  ["2020–Oct 2026", observations.filter((p) => p.date >= "2020")],
];
const leads = [0, 1, 2, 3, 4, 5, 6];
function r(sample, lead, forward = false) {
  return correlation(
    sample.map(({ i, gold, goldYoY }) => [
      months[i - lead].growth,
      forward ? change(gold, months[i - lead].gold) : goldYoY,
    ]),
  );
}
assert.equal(observations.length, 214);
assert.equal(r(observations, 3).toFixed(3), "-0.004");
assert.equal(r(observations, 3, true).toFixed(3), "0.037");

const colors = ["#ae6400", "#087a79", "#4265b0"];
function chart(file, title, caption, labels, series, yAxis = {}) {
  const e = init(null, null, { renderer: "svg", ssr: true, width: 800, height: 340 });
  e.setOption({
    animation: false,
    backgroundColor: "#faf9f5",
    color: colors,
    textStyle: { fontFamily: "sans-serif", color: "#283639" },
    title: {
      text: title,
      subtext: caption,
      left: 18,
      top: 12,
      textStyle: { fontSize: 19 },
      subtextStyle: { fontSize: 13, color: "#46575b" },
    },
    legend: {
      data: series.map((s) => s.name),
      left: 20,
      bottom: 9,
      selectedMode: false,
      textStyle: { color: "#283639" },
    },
    grid: { left: 60, right: 30, top: 83, bottom: 67 },
    xAxis: {
      type: "category",
      data: labels,
      axisLabel: { color: "#45555a", hideOverlap: true },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      splitNumber: 5,
      axisLabel: { color: "#45555a" },
      splitLine: { lineStyle: { color: "#d4dcd9" } },
      ...yAxis,
    },
    series,
  });
  writeFileSync(new URL(`${file}.svg`, dir), e.renderToSVGString());
  e.dispose();
}
const line = (name, data, dashed = false) => ({
  name,
  data,
  type: "line",
  showSymbol: false,
  lineStyle: { width: 3, type: dashed ? "dashed" : "solid" },
});
const recent = months.filter((p) => p.date >= "2025-12");
chart(
  "divergence",
  "Same window, same starting point",
  "December 2025 = 100  ·  through October 2026",
  recent.map((p) => p.date),
  [
    line(
      "Gold · monthly average in USD",
      recent.map((p) => (100 * p.gold) / recent[0].gold),
    ),
    line(
      "China M2 · month-end in CNY",
      recent.map((p) => (100 * p.m2) / recent[0].m2),
      true,
    ),
  ],
  { scale: true },
);
chart(
  "history",
  "Gold and broad money do not always move together",
  "Monthly year-over-year change (%)  ·  January 2009 to October 2026",
  observations.map((p) => p.date),
  [
    line(
      "Gold · USD",
      observations.map((p) => p.goldYoY),
    ),
    line(
      "China M2 · CNY",
      observations.map((p) => p.growth),
      true,
    ),
  ],
);
chart(
  "lead",
  "Does moving the money series forward improve the match?",
  "Pearson correlation (−1 to +1)  ·  positive lag means M2 is observed in an earlier month",
  leads.map((n) => `${n}m`),
  groups.map(([name, data]) => ({ name, type: "bar", data: leads.map((n) => r(data, n)) })),
  { min: -1, max: 1, interval: 0.5 },
);
const demand = csv("demand.csv");
chart(
  "demand",
  "Who was buying gold in China?",
  "Tonnes per month  ·  different indicators; bars must not be added together",
  demand.map((row) => row[0]),
  ["SGE withdrawals", "PBOC reserve additions", "Chinese ETF additions"].map((name, i) => ({
    name,
    type: "bar",
    data: demand.map((row) => +row[i + 1]),
    label: { show: true, position: "top", color: "#334345" },
  })),
);
console.log("Level correlation:", correlation(months.map((m) => [m.m2, m.gold])));
console.table(
  groups.map(([period, s]) => ({
    period,
    n: s.length,
    sameMonth: r(s, 0),
    lead3: r(s, 3),
    forward3: r(s, 3, true),
  })),
);
