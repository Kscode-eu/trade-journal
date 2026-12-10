import { optionValue, type OptionKind, type OptionPlan } from "./options-engine";
export const OPTION_SOURCES = [
  {
    name: "OptionStrat · builder tutorial",
    url: "https://optionstrat.com/tutorials/options-builder",
  },
  {
    name: "ProjectFinance (ProjectOption) · strategy guides",
    url: "https://www.projectfinance.com/options-trading-strategies/",
  },
  {
    name: "OIC · strategy library",
    url: "https://www.optionseducation.org/strategies/all-strategies-en",
  },
  {
    name: "OIC · Greeks",
    url: "https://www.optionseducation.org/advancedconcepts/understanding-options-greeks",
  },
  {
    name: "OIC · exercise & assignment",
    url: "https://www.optionseducation.org/getcontentasset/75ce7156-87ae-4edf-9c7a-1b0007e4c717/dfc3d011-8f63-43f6-9ed8-4b444333a1d0/understandingassignment_2.pdf",
  },
  {
    name: "ProjectFinance · iron condor management study",
    url: "https://www.projectfinance.com/iron-condor-management/",
  },
];
type Recipe = [OptionKind, "buy" | "sell", number, number];
export interface OptionStrategy {
  id: string;
  name: string;
  outlook: "Bullish" | "Bearish" | "Neutral" | "Big move" | "Hedge";
  description: string;
  watch: string;
  management: string;
  recipe: Recipe[];
}
export const OPTION_STRATEGIES: OptionStrategy[] = [
  {
    id: "bull-call",
    name: "Bull call spread",
    outlook: "Bullish",
    description:
      "Buy a call and sell a higher-strike call. Lower entry cost than a standalone call, with a capped upside.",
    watch:
      "A slow rise may not cover the debit. Both options must share an expiration and contract size.",
    management:
      "If the bullish thesis breaks, compare closing the spread with keeping the remaining risk. Near the upper strike, compare the small remaining reward with assignment exposure.",
    recipe: [
      ["call", "buy", 1, 1],
      ["call", "sell", 1.1, 1],
    ],
  },
  {
    id: "bear-put",
    name: "Bear put spread",
    outlook: "Bearish",
    description:
      "Buy a put and sell a lower-strike put to express a measured decline with limited entry risk.",
    watch:
      "The short put caps gains during a large drop. Time decay can hurt before the decline happens.",
    management:
      "If price rebounds, reassess the thesis. If both puts become deep in the money, compare closing with the remaining spread value and assignment obligations.",
    recipe: [
      ["put", "buy", 1, 1],
      ["put", "sell", 0.9, 1],
    ],
  },
  {
    id: "bull-put",
    name: "Bull put spread",
    outlook: "Bullish",
    description:
      "Sell a put and buy a lower-strike put for a credit, seeking a finish above the short strike.",
    watch:
      "The credit is smaller than the spread width; a decline can produce a larger loss than the initial income.",
    management:
      "When price approaches the short put, compare closing, reducing size, or rolling as a new trade. Preserve the long protection when assessing downside.",
    recipe: [
      ["put", "sell", 0.95, 1],
      ["put", "buy", 0.9, 1],
    ],
  },
  {
    id: "bear-call",
    name: "Bear call spread",
    outlook: "Bearish",
    description:
      "Sell a call and buy a higher-strike call for a credit, seeking a finish below the short strike.",
    watch:
      "A sharp rally hurts. Short calls may be assigned before expiry, especially around dividends.",
    management:
      "If the rally invalidates your outlook, compare a full spread exit with a newly priced roll. Keeping only the short call creates uncapped upside risk.",
    recipe: [
      ["call", "sell", 1.05, 1],
      ["call", "buy", 1.1, 1],
    ],
  },
  {
    id: "iron-condor",
    name: "Iron condor",
    outlook: "Neutral",
    description:
      "Combine a bull put credit spread with a bear call credit spread, aiming for a finish between the short strikes.",
    watch:
      "Either wing can be threatened. Low entry credit can conceal a poor reward-to-loss ratio.",
    management:
      "On a breakout, evaluate closing the tested spread or the whole position. Moving the other side adds reversal risk; a roll realizes the old result and opens new exposure.",
    recipe: [
      ["put", "buy", 0.9, 1],
      ["put", "sell", 0.95, 1],
      ["call", "sell", 1.05, 1],
      ["call", "buy", 1.1, 1],
    ],
  },
  {
    id: "iron-butterfly",
    name: "Iron butterfly",
    outlook: "Neutral",
    description:
      "Sell a call and put at the same strike and buy outer protection. The best expiry result is near the middle strike.",
    watch:
      "A narrower profitable range than many condors. Near expiry, small price changes can sharply change exposure.",
    management:
      "If the underlying drifts away from the center, compare remaining reward with loss capacity. Avoid assuming the initial credit is already earned.",
    recipe: [
      ["put", "buy", 0.9, 1],
      ["put", "sell", 1, 1],
      ["call", "sell", 1, 1],
      ["call", "buy", 1.1, 1],
    ],
  },
  {
    id: "long-call",
    name: "Long call",
    outlook: "Bullish",
    description:
      "Pay a premium for upside participation with loss limited to that premium and costs.",
    watch:
      "Direction alone is insufficient: time decay and falling implied volatility can outweigh a modest rally.",
    management:
      "If the expected catalyst passes without a move, review remaining time value and the original exit budget before adding capital.",
    recipe: [["call", "buy", 1, 1]],
  },
  {
    id: "long-put",
    name: "Long put",
    outlook: "Bearish",
    description:
      "Pay a premium to benefit from a decline. The maximum payoff is reached if the underlying falls to zero.",
    watch:
      "A slow decline can still lose money after premium and decay. Profits are finite because price cannot fall below zero.",
    management:
      "If the drop occurs, compare taking gains with paying further decay to hold. If price recovers, reassess the downside catalyst.",
    recipe: [["put", "buy", 1, 1]],
  },
  {
    id: "covered-call",
    name: "Covered call",
    outlook: "Bullish",
    description:
      "Own shares and sell a call against them. Premium cushions a small decline while giving up gains beyond the strike.",
    watch:
      "The stock retains substantial downside. Share coverage must match the option deliverable.",
    management:
      "Be willing to deliver the shares at the strike. If the stock falls, reassess the stock investment; repeated call sales do not eliminate its losses.",
    recipe: [
      ["stock", "buy", 1, 100],
      ["call", "sell", 1.05, 1],
    ],
  },
  {
    id: "cash-put",
    name: "Cash-secured put",
    outlook: "Bullish",
    description:
      "Sell a put while reserving enough cash to purchase the shares at the strike if assigned.",
    watch:
      "The cash reserve is an external requirement, not included in net premium. Loss can approach strike × shares less credit.",
    management:
      "If assigned, the position becomes stock. Confirm the full purchase obligation, and only consider a roll if its new risk fits the plan.",
    recipe: [["put", "sell", 0.95, 1]],
  },
  {
    id: "protective-put",
    name: "Protective put",
    outlook: "Hedge",
    description:
      "Own shares and buy a put to establish a downside floor for the modeled expiration.",
    watch: "The hedge costs premium and expires. After expiry the shares are no longer protected.",
    management:
      "As the hedge expires, compare selling shares, renewing protection at its new cost, or accepting unhedged exposure.",
    recipe: [
      ["stock", "buy", 1, 100],
      ["put", "buy", 0.95, 1],
    ],
  },
  {
    id: "collar",
    name: "Collar",
    outlook: "Hedge",
    description:
      "Combine stock, a protective put and a short call. Call income offsets some put cost while capping upside.",
    watch:
      "The short call can remove the shares through assignment; the put only protects while it remains active.",
    management:
      "If price reaches either boundary, review whether you still want the shares. Compare closing the package with accepting the exercise or assignment outcome.",
    recipe: [
      ["stock", "buy", 1, 100],
      ["put", "buy", 0.95, 1],
      ["call", "sell", 1.05, 1],
    ],
  },
  {
    id: "straddle",
    name: "Long straddle",
    outlook: "Big move",
    description:
      "Buy a call and a put at the same strike to seek a sufficiently large move in either direction.",
    watch:
      "Both premiums must be recovered. Post-event volatility contraction can offset a correct directional move.",
    management:
      "Stress test a quiet market and an IV drop. After the catalyst, compare closing with the cost of waiting for another move.",
    recipe: [
      ["call", "buy", 1, 1],
      ["put", "buy", 1, 1],
    ],
  },
  {
    id: "strangle",
    name: "Long strangle",
    outlook: "Big move",
    description:
      "Buy an out-of-the-money call and put. Entry cost is lower than a comparable straddle but the required move is larger.",
    watch: "Both legs may expire worthless if price stays between strikes.",
    management:
      "Set a catalyst deadline and loss budget. A move that merely reaches one strike may still leave the overall position losing.",
    recipe: [
      ["put", "buy", 0.95, 1],
      ["call", "buy", 1.05, 1],
    ],
  },
  {
    id: "butterfly",
    name: "Call butterfly",
    outlook: "Neutral",
    description:
      "Buy one low-strike call, sell two middle calls and buy one high call with equal strike spacing.",
    watch:
      "Maximum profit requires a finish near the middle. The peak is not a likely or guaranteed result.",
    management:
      "As expiry approaches, compare closing with increasing sensitivity near the middle strike and the possibility of partial assignment.",
    recipe: [
      ["call", "buy", 0.9, 1],
      ["call", "sell", 1, 2],
      ["call", "buy", 1.1, 1],
    ],
  },
  {
    id: "call-condor",
    name: "Call condor",
    outlook: "Neutral",
    description:
      "Buy the outer calls and sell two inner calls to create a wider target zone than a butterfly.",
    watch:
      "Multiple legs add spread and fee costs. Equal outer wing widths are used in this example.",
    management:
      "If price leaves the target zone, compare reducing the position with the remaining debit at risk rather than widening the wings automatically.",
    recipe: [
      ["call", "buy", 0.9, 1],
      ["call", "sell", 0.95, 1],
      ["call", "sell", 1.05, 1],
      ["call", "buy", 1.1, 1],
    ],
  },
  {
    id: "short-straddle",
    name: "Short straddle",
    outlook: "Neutral",
    description:
      "Sell a call and a put at the same strike to collect premium in a quiet market. Advanced, uncovered exposure.",
    watch: "Upside loss is unlimited and downside loss is substantial. Margin can rise abruptly.",
    management:
      "When a move accelerates, compare closing or adding defined protection. A stop order cannot guarantee a fill during a gap.",
    recipe: [
      ["call", "sell", 1, 1],
      ["put", "sell", 1, 1],
    ],
  },
  {
    id: "short-strangle",
    name: "Short strangle",
    outlook: "Neutral",
    description:
      "Sell an out-of-the-money put and call for a credit across a wider range. Advanced, uncovered exposure.",
    watch:
      "The short call has unlimited loss potential; widening strikes does not remove tail risk.",
    management:
      "Review margin under both a rally and a crash. Adding a hedge changes cost and risk; model the whole revised position before considering it.",
    recipe: [
      ["put", "sell", 0.95, 1],
      ["call", "sell", 1.05, 1],
    ],
  },
];
export function strategyPlan(id = "bull-call", spot = 100, symbol = "SPY"): OptionPlan {
  const strategy = OPTION_STRATEGIES.find((s) => s.id === id) ?? OPTION_STRATEGIES[0]!;
  const p: OptionPlan = {
    name: strategy.name,
    symbol,
    spot,
    days: 30,
    iv: 30,
    rate: 4,
    dividend: 0,
    multiplier: 100,
    fees: 0,
    notes: "",
    legs: [],
  };
  p.legs = strategy.recipe.map(([kind, side, factor, quantity], i) => {
    const strike = Math.max(0.01, Math.round(spot * factor * 100) / 100);
    return {
      id: `leg-${i}`,
      kind,
      side,
      quantity,
      strike,
      premium: Number(optionValue(kind, spot, strike, p.days, p.iv, p.rate, p.dividend).toFixed(2)),
    };
  });
  return p;
}
export const OPTION_LESSONS = [
  [
    "Rights, obligations & contract size",
    "A call gives its buyer the right to buy; a put gives the right to sell at the strike. Sellers take the corresponding obligation if assigned. Standard US equity options usually represent 100 shares, but adjusted contracts can have different deliverables. Premiums here are per share; stock quantities are shares.",
  ],
  [
    "Expiry payoff versus today's value",
    "Expiry P/L uses intrinsic value minus entry cost and fees. Before expiry, option value also depends on remaining time, implied volatility, rates and dividends. A profitable expiry diagram does not imply the position can be closed for that result today.",
  ],
  [
    "Delta, gamma, theta & vega",
    "Delta estimates the position's dollar response to a $1 underlying move; gamma describes how delta changes. Theta here is the modeled change over one calendar day. Vega is the modeled change after a one percentage point IV increase. These sensitivities change with the market, and are not probabilities or forecasts.",
  ],
  [
    "Volatility, skew & events",
    "IV is an input inferred from option prices, not a promised future move. Different strikes and expirations often have different IV. This workspace uses one IV for all legs; test an IV drop after earnings and an IV spike during a selloff. Real bid/ask spreads can also widen.",
  ],
  [
    "Assignment, dividends & expiration",
    "American-style short options can be assigned before expiry. Calls near an ex-dividend date and deep in-the-money options need particular attention. A spread's long leg does not automatically protect you operationally when its short leg is assigned. Confirm broker exercise cutoffs, settlement type, buying power and residual shares, including after-hours pin risk.",
  ],
  [
    "Rolling is a new trade",
    "A roll closes an existing contract and opens another. Keep the realized result, additional credit or debit, fees and new risk together. Extending time or moving strikes does not erase a loss. Compare holding, reducing, closing and rolling against the same risk budget.",
  ],
  [
    "Execution & sizing",
    "Use current bid/ask quotes and actual fills before trading. An end-of-day close or model price is not executable. Multi-leg limit orders can reduce legging exposure, but fills are not guaranteed. Expiry max loss is not margin or buying power; borrow costs, dividends, slippage and assignment-related costs are outside this model.",
  ],
  [
    "Calendars, diagonals & model boundaries",
    "Calendar and diagonal spreads use different expirations and need per-leg volatility, exercise and settlement modeling. This version intentionally models one shared expiration only. It uses European Black–Scholes for interim values, so American early-exercise value and discrete dividends are not captured.",
  ],
];
