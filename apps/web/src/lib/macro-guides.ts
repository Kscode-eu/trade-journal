// Scenarios depend on what was priced in before the release.
export const channels = {
  policy: {
    name: "Monetary policy",
    cases: ["Higher rate path than priced", "Lower rate path than priced"],
    assets: [
      [
        "Higher real yields raise the cost of holding gold, which pays no interest.",
        "Falling real yields and a weaker dollar can support dollar-priced gold.",
      ],
      [
        "Tighter funding can weigh on BTC if traders cut leverage.",
        "Easier funding can support BTC, unless the Fed is responding to financial stress.",
      ],
      [
        "Higher discount rates reduce the value today of profits expected years from now.",
        "Lower yields can lift growth-stock valuations; an emergency cut can signal weaker profits.",
      ],
    ],
  },
  prices: {
    name: "Inflation",
    cases: ["Hotter than forecast", "Cooler than forecast"],
    assets: [
      [
        "Gold can fall if traders price in tighter policy and real yields rise. If inflation expectations rise faster than yields, gold can gain instead.",
        "Lower real yields or a softer dollar can support gold. A drop in inflation alone is not enough.",
      ],
      [
        "If a hot reading pushes yields higher and traders reduce risk, BTC can fall. It is not a dependable short-term inflation hedge.",
        "BTC may benefit if expectations of easier policy bring buyers back to risk assets.",
      ],
      [
        "Fewer expected rate cuts can pressure expensive growth stocks. Rising input costs can also squeeze margins.",
        "Lower expected rates can lift valuations, especially if demand and earnings hold up.",
      ],
    ],
  },
  activity: {
    name: "Growth & employment",
    cases: ["Stronger economy than forecast", "Weaker economy than forecast"],
    assets: [
      [
        "Resilient demand can push yields and the dollar up, weighing on gold.",
        "Falling yields or demand for safety can support gold; a rush for dollar cash can work against it.",
      ],
      [
        "BTC may rise with risk appetite or fall if stronger activity delays rate cuts. Watch which move leads: equities or yields.",
        "A mild slowdown can support easing expectations. A recession scare can trigger selling even as yields fall.",
      ],
      [
        "Stronger demand supports earnings, but higher yields can offset that benefit for growth stocks.",
        "A modest miss can lower discount rates; a severe miss can hurt sales expectations more than lower rates help.",
      ],
    ],
  },
} as const;

interface Guide {
  title: string;
  match: RegExp;
  channel: keyof typeof channels;
  meaning: string;
  source: string;
}

const fed = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm";
const jobs = "https://www.bls.gov/news.release/empsit.toc.htm";

export const guides: Guide[] = [
  {
    title: "FOMC rate decision & statement",
    match: /federal funds rate|fomc statement/i,
    channel: "policy",
    source: fed,
    meaning:
      "The Fed sets a target range for overnight rates. Compare both the decision and the wording with expectations: a fully expected cut can still send yields up if the statement signals fewer cuts ahead.",
  },
  {
    title: "FOMC projections & dot plot",
    match: /fomc economic projections/i,
    channel: "policy",
    source: fed,
    meaning:
      "Each dot is one policymaker’s view of the appropriate rate, not a commitment. Compare the median path with market pricing and read it alongside the growth and inflation projections.",
  },
  {
    title: "Fed press conferences, speeches & minutes",
    match: /fomc|fed chair|fed .*speaks/i,
    channel: "policy",
    source: fed,
    meaning:
      "The chair’s Q&A can change how markets read the statement. Minutes describe an earlier meeting; an individual speech is one policymaker’s view. Listen for new conditions for tightening or easing.",
  },
  {
    title: "Consumer Price Index (CPI)",
    match: /\bcpi\b|consumer price index/i,
    channel: "prices",
    source: "https://www.bls.gov/cpi/",
    meaning:
      "CPI measures prices paid by urban consumers. Core excludes food and energy. Compare each reading with its own forecast: a gasoline-driven headline surprise can tell a different story from persistent services inflation.",
  },
  {
    title: "Producer Price Index (PPI)",
    match: /\bppi\b|producer price index/i,
    channel: "prices",
    source: "https://www.bls.gov/ppi/",
    meaning:
      "PPI measures prices domestic producers receive. Higher producer prices can feed into consumer prices or compress margins; pass-through is not automatic. Some PPI components also inform PCE inflation.",
  },
  {
    title: "PCE inflation",
    match: /pce price|pce inflation/i,
    channel: "prices",
    source: "https://www.bea.gov/data/personal-consumption-expenditures-price-index",
    meaning:
      "The Fed’s 2% goal refers to headline PCE inflation. Core PCE strips out food and energy to help identify the underlying trend. CPI and PPI can foreshadow parts of this report, reducing the surprise.",
  },
  {
    title: "Nonfarm payrolls (NFP)",
    match: /non-?farm (employment change|payroll)/i,
    channel: "activity",
    source: jobs,
    meaning:
      "Payrolls count jobs on employers’ books. A larger gain implies stronger hiring, but downward revisions to earlier months can erase a headline beat. Read wages and unemployment at the same time.",
  },
  {
    title: "Average hourly earnings",
    match: /hourly earnings/i,
    channel: "prices",
    source: jobs,
    meaning:
      "Wage growth measures average hourly pay on private payrolls. Faster pay gains can sustain spending and services inflation; changes in the mix of workers can also move the average.",
  },
  {
    title: "Unemployment rate",
    match: /unemployment rate/i,
    channel: "activity",
    source: jobs,
    meaning:
      "This household survey measures the share of the labor force looking for work. Lower unemployment than forecast usually points to a tighter market; check whether people found jobs or left the labor force.",
  },
  {
    title: "Weekly jobless claims",
    match: /(?:unemployment|jobless) claims/i,
    channel: "activity",
    source: "https://oui.doleta.gov/unemploy/claims.asp",
    meaning:
      "Initial claims count new applications for unemployment insurance. Fewer claims than forecast suggest a stronger labor market; more suggest weakness. Holidays can distort any single week.",
  },
  {
    title: "JOLTS job openings",
    match: /jolts|job openings/i,
    channel: "activity",
    source: "https://www.bls.gov/jlt/",
    meaning:
      "Openings measure vacancies, not hires. More unfilled positions than forecast can signal tight labor demand; compare hires and quits before concluding wage pressure is rising.",
  },
  {
    title: "ADP employment",
    match: /\badp\b/i,
    channel: "activity",
    source: "https://adpemploymentreport.com/",
    meaning:
      "ADP estimates changes in private employment from payroll records. Stronger hiring can shift rate expectations, but ADP and official payrolls cover different populations and can diverge.",
  },
  {
    title: "Gross domestic product (GDP)",
    match: /\bgdp\b(?! price)/i,
    channel: "activity",
    source: "https://www.bea.gov/data/gdp/gross-domestic-product",
    meaning:
      "Real GDP measures inflation-adjusted output. Strong final demand is a different signal from a buildup of unsold inventories. Advance estimates can be revised.",
  },
  {
    title: "Retail sales",
    match: /retail sales/i,
    channel: "activity",
    source: "https://www.census.gov/retail/index.html",
    meaning:
      "Sales track consumer spending at retailers in dollars, before adjusting for inflation. Compare the headline with sales excluding autos; rising gasoline prices can lift receipts without stronger volumes.",
  },
  {
    title: "ISM manufacturing & services PMI",
    match: /ism .*pmi/i,
    channel: "activity",
    source:
      "https://www.ismworld.org/supply-management-news-and-reports/reports/ism-report-on-business/",
    meaning:
      "Purchasing managers report whether business is improving or worsening. Above 50 signals expansion, but a reading of 51 against a forecast of 54 is still a downside surprise. Check new orders and prices paid.",
  },
  {
    title: "Consumer sentiment",
    match: /uom .*sentiment/i,
    channel: "activity",
    source: "https://www.sca.isr.umich.edu/",
    meaning:
      "Michigan’s survey asks households about finances and the outlook. Stronger confidence may support spending, but stated intentions do not always translate into purchases.",
  },
  {
    title: "Household inflation expectations",
    match: /uom .*inflation expectations/i,
    channel: "prices",
    source: "https://www.sca.isr.umich.edu/",
    meaning:
      "Households report how much they expect prices to rise. Longer-term expectations drifting higher can concern the Fed even when current inflation is falling. Compare the one-year and longer-term readings.",
  },
  {
    title: "Flash manufacturing & services PMI",
    match: /(?:manufacturing|services|composite) pmi/i,
    channel: "activity",
    source: "https://www.pmi.spglobal.com/",
    meaning:
      "S&P Global surveys businesses about month-to-month conditions. The flash reading is an early estimate. Compare it with the forecast, then separate changes in output and orders from changes in selling prices.",
  },
  {
    title: "Durable goods orders",
    match: /durable goods/i,
    channel: "activity",
    source: "https://www.census.gov/manufacturing/m3/",
    meaning:
      "New orders for long-lived goods are an early signal of demand. Aircraft orders can swing the total; nondefense capital goods orders excluding aircraft give a clearer read on business investment.",
  },
  {
    title: "Employment costs",
    match: /employment cost index|unit labor costs/i,
    channel: "prices",
    source: "https://www.bls.gov/",
    meaning:
      "The Employment Cost Index tracks compensation for a fixed mix of jobs. Unit labor costs measure labor costs per unit of output. Faster growth than expected can pressure margins or prices, especially if firms cannot improve productivity.",
  },
  {
    title: "Housing starts & building permits",
    match: /housing starts|building permits/i,
    channel: "activity",
    source: "https://www.census.gov/construction/nrc/",
    meaning:
      "Starts count homes where construction has begun; permits track authorizations that can lead to future building. Housing responds to mortgage rates, but weather and multifamily projects can make one month noisy.",
  },
  {
    title: "GDP price index",
    match: /gdp price/i,
    channel: "prices",
    source: "https://www.bea.gov/data/prices-inflation/gdp-price-index",
    meaning:
      "This index measures prices of domestically produced final goods and services, including exports but excluding imports. A hotter reading points to more price pressure, not faster real output growth.",
  },
];

export const guideFor = (title: string) => guides.find((guide) => guide.match.test(title));
