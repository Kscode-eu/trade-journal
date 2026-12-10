import type { Month, ResearchData } from "../lib/gold-dashboard";

const feeds = [
  ["World Bank gold · XAU Ticker CSV mirror", "https://xauticker.com/gold-price-history/data.csv"],
  [
    "China M2 · PBOC via Eastmoney",
    "https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPT_ECONOMY_CURRENCY_SUPPLY&columns=REPORT_DATE,BASIC_CURRENCY,BASIC_CURRENCY_SAME&pageNumber=1&pageSize=500&sortColumns=REPORT_DATE&sortTypes=-1",
  ],
  [
    "US M2, Treasury yield and FX · Federal Reserve / FRED",
    "https://fred.stlouisfed.org/graph/fredgraph.csv?id=M2SL,GS2,EXCHUS,EXUSEU,EXJPUS&cosd=2008-01-01",
  ],
  [
    "Euro area M2 · ECB",
    "https://data-api.ecb.europa.eu/service/data/BSI/M.U2.N.V.M20.X.1.U2.2300.Z01.E?format=csvdata&startPeriod=2008-01",
  ],
  [
    "Japan M2 · BOJ",
    "https://www.stat-search.boj.or.jp/api/v1/getDataCode?lang=en&db=MD02&code=MAM1NAM2M2MO&startDate=200801&format=json",
  ],
  [
    "China official gold holdings · SAFE via Corgano",
    "https://goldprice.corgano.com/china-gold-reserves",
  ],
] as const;
export async function downloadGoldData(): Promise<ResearchData> {
  const texts = await Promise.all(
    feeds.map(async ([name, url]) => {
      try {
        const res = await fetch(url, {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
          headers: { "user-agent": "Mozilla/5.0 (Trade Journal research)" },
        });
        if (!res.ok) throw Error();
        return await res.text();
      } catch {
        throw Error(`Download failed: ${name}`);
      }
    }),
  );
  const byDate = new Map<string, Month>();
  const downloaded = new Date().toISOString();
  const last = feeds.map(() => "");
  function add(
    feed: number,
    date: string | undefined,
    key: Exclude<keyof Month, "date">,
    raw: unknown,
    scale = 1,
  ) {
    if (
      !date ||
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(date) ||
      date < "2008-01" ||
      date >= downloaded.slice(0, 7)
    )
      return;
    if ((typeof raw !== "string" && typeof raw !== "number") || String(raw).trim() === "") return;
    const value = Number(raw) * scale;
    if (!Number.isFinite(value) || (value <= 0 && key !== "yield2" && key !== "chinaGrowth"))
      return;
    const row = byDate.get(date) ?? { date };
    row[key] = value;
    byDate.set(date, row);
    if (date > last[feed]!) last[feed] = date;
  }
  for (const line of texts[0]!.split(/\r?\n/)) {
    const [date, price] = line.split(",");
    add(0, date, "gold", price);
  }
  for (const row of JSON.parse(texts[1]!).result.data) {
    const date = row.REPORT_DATE.slice(0, 7);
    add(1, date, "china", row.BASIC_CURRENCY, 0.0001);
    add(1, date, "chinaGrowth", row.BASIC_CURRENCY_SAME);
  }
  const [header, ...fed] = texts[2]!.trim().split(/\r?\n/);
  if (header !== "observation_date,M2SL,GS2,EXCHUS,EXUSEU,EXJPUS")
    throw Error("FRED columns changed");
  for (const line of fed) {
    const [date, us, y, cny, eur, jpy] = line.split(",");
    const m = date?.slice(0, 7);
    add(2, m, "us", us, 0.001);
    add(2, m, "yield2", y);
    add(2, m, "cnyPerUsd", cny);
    add(2, m, "usdPerEur", eur);
    add(2, m, "jpyPerUsd", jpy);
  }
  const [ecbHead, ...ecb] = texts[3]!.trim().split(/\r?\n/);
  if (ecbHead?.split(",").slice(12, 14).join(",") !== "TIME_PERIOD,OBS_VALUE")
    throw Error("ECB columns changed");
  for (const line of ecb) {
    // Both numeric fields precede the quoted, free-text SDMX metadata.
    const cols = line.split(",", 14);
    add(3, cols[12], "euro", cols[13], 0.000001);
  }
  const [jp] = JSON.parse(texts[4]!).RESULTSET;
  if (jp.UNIT !== "100 million yen" || jp.SERIES_CODE !== "MAM1NAM2M2MO")
    throw Error("BOJ series changed");
  jp.VALUES.SURVEY_DATES.forEach((v: number, i: number) =>
    add(4, String(v).replace(/^(\d{4})(\d{2})$/, "$1-$2"), "japan", jp.VALUES.VALUES[i], 0.0001),
  );
  for (const match of texts[5]!.matchAll(
    /<tr><td class="sym">([A-Z][a-z]{2}) (\d{4})<\/td><td>([\d.]+)<\/td>/g,
  )) {
    const m = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ").indexOf(match[1]!) + 1;
    add(5, `${match[2]}-${String(m).padStart(2, "0")}`, "official", match[3], 31.1034768); // million fine oz → tonnes
  }
  const rows = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  for (const r of rows) {
    if (r.us && r.china && r.euro && r.japan && r.usdPerEur && r.cnyPerUsd && r.jpyPerUsd)
      r.g4 = r.us + r.china / r.cnyPerUsd + r.euro * r.usdPerEur + r.japan / r.jpyPerUsd;
  }
  if (
    last.some((x) => !x) ||
    rows.filter((r) => r.gold && r.g4 && r.chinaGrowth != null && r.yield2 != null).length < 120 ||
    rows.filter((r) => r.official).length < 12
  )
    throw Error("Incomplete provider history; cannot refresh the research dataset");
  return {
    rows,
    downloaded,
    sources: feeds.map(([name, url], i) => ({ name, url, latest: last[i]! })),
  };
}
