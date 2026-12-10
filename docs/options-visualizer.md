# Option Visualizer

Open **Option Visualizer** in the sidebar (`/options`). This is a research and planning tool, not an order-entry connection. It uses the journal's existing AI provider and model settings.

## Workflow

1. Load one of 18 strategy templates. Initial premiums are illustrative European model values, not quotes. Templates reset the pricing assumptions.
2. Set the symbol, underlying price, shared time to expiration, volatility, rates, dividend yield, contract multiplier and total expected fees.
3. Edit up to 12 legs: buy/sell calls, puts or stock. Option quantities are contracts; stock quantities are shares. Enter the intended premium per share or use a dated Massive close.
4. Compare expiry payoff with interim model values. Change price, elapsed calendar days and IV; the scenario table gives additional stress cases.
5. Write your thesis, review triggers, dollar loss budget, catalyst deadline and assignment plan. Save locally or export/import a JSON plan.
6. Ask the assistant to compare alternatives using the current legs and scenario. Chat sends the current plan, notes and recent conversation to the configured AI provider. It has no web or brokerage tools.

The current draft and up to 30 named strategies are stored in this browser. Saving an existing name replaces it. Export for backup or transfer; these plans are not stored as executed journal trades. Imported dated legs refresh the remaining-day horizon on reload. An open session does not automatically roll the clock forward. Horizon is a calendar-day approximation, not an exchange calendar or broker exercise cutoff.

## Massive Basic integration

Enter an existing API key in the expandable **Massive options data** panel, or set `MASSIVE_API_KEY` on the web server. Environment configuration takes precedence. UI-saved keys use the same AES-256-GCM encrypted settings storage as the journal's other credentials. No key is returned to the browser. The connection can be removed from the panel when it is not environment-managed.

The Basic plan lists five calls per minute, reference data and end-of-day pricing. Snapshot IV, Greeks and executable bid/ask quotes are not requested. See [Massive's options plans](https://massive.com/options).

- [Contract reference](https://massive.com/docs/rest/options/contracts/all-contracts): filter by underlying and exact expiration; load further pages explicitly. No automatic full-chain polling.
- [Previous-session aggregate](https://massive.com/docs/rest/options/aggregates/previous-day-bar): one explicit request for a selected contract, with unadjusted prices. A missing bar is reported, never replaced by zero. The result is labeled with its session date and retained as entry-price provenance.
- [Authentication](https://massive.com/docs/rest/quickstart): a server-only Bearer header to `api.massive.com`. Redirects are rejected; raw provider error bodies are not exposed.

Requests are deduplicated, cached for five minutes per credential and limited to five upstream calls in a rolling minute per server process. External applications or multiple web instances can still exhaust the account-wide allowance; provider 429 responses are surfaced. The integration does not verify a saved key until a data lookup is made.

Only standard 100-share contracts with no additional deliverables are imported. All imported legs must share an expiration and underlying. Adding a dated leg sets the whole builder's common horizon; review any manually entered legs. Editing strike, type or premium removes that leg's historical-price label. Editing the symbol, multiplier or horizon clears historical contract labels. Spot and IV remain user inputs; an options subscription does not imply access to underlying stock data.

## Financial model and research decisions

Expiry P/L is computed exactly over non-negative underlying prices:

`sum(signed units × (intrinsic value − entry price)) − total fees`

Calls use `max(S − K, 0)` and puts use `max(K − S, 0)`. Stock value is `S`; stock units are shares. Option units are quantity × contract multiplier. Fees are whole-position estimated entry plus exit costs, deducted once.

Payoff is linear between strikes. Maximum gain/loss and break-evens are calculated from zero, strike boundaries and the final segment's slope, independently of chart bounds. A positive terminal slope gives unlimited gain; a negative slope gives unlimited loss. Offset portfolios can have zero-P/L intervals rather than unique break-even prices. Maximum expiry loss is not broker margin, and settlement events can create temporary stock exposure outside this diagram.

Interim values use European Black–Scholes with continuous dividend yield and a 365-day year. Zero time uses intrinsic value; zero volatility uses discounted deterministic payoff. Greeks are finite differences: dollar delta per $1 underlying move, gamma, one-calendar-day theta, and vega for a one percentage point IV increase. Greeks at expiry strike discontinuities should not be treated as smooth forecasts. An entry premium different from model value creates an immediate modeled P/L difference.

The model does not represent American early exercise, strike-by-strike volatility skew, discrete dividends, changing volatility surfaces, borrowing costs, slippage or bid/ask spreads. These limitations matter for US equity options. Multiple-expiration calendars and diagonals are discussed in Learn but deliberately not modeled as common-expiry payoffs.

### Strategy selection

The catalog spans four vertical spreads, long calls and puts, covered calls, cash-secured puts, protective puts, collars, long and short straddles/strangles, iron condors, iron butterflies, call butterflies and call condors. Cash backing is an external obligation: a short put's premium is not the capital required to take assignment. Covered positions require matching shares and deliverables. Uncovered short-call exposure is explicitly marked unlimited.

[ProjectFinance / ProjectOption's strategy guides](https://www.projectfinance.com/options-trading-strategies/) provide the outlook-based educational organization. [OIC's strategy library](https://www.optionseducation.org/strategies/all-strategies-en) provides a broader reference for constructions. These are original summaries and implementations, not copied product content.

[OptionStrat's builder tutorial](https://optionstrat.com/tutorials/options-builder) informed the separation of price, time and volatility exploration. Its tutorial was available through search indexing; direct retrieval returned HTTP 403 during research. No proprietary data or code was imported.

### When conditions change

The management panel asks the user to compare holding, reducing, closing, adding protection and rolling. It intentionally does not prescribe universal profit targets or stops. [ProjectFinance's iron-condor management study](https://www.projectfinance.com/iron-condor-management/) compares several historical exit rules, illustrates the distinction between loss relative to entry credit and the buyback price, and considers costs. Historical results are not a universal optimal rule.

Key checks incorporated in the educational content:

- A directionally correct long option can lose value through decay or falling IV. [OIC on Greeks](https://www.optionseducation.org/advancedconcepts/understanding-options-greeks).
- A short option carries exercise obligations even when part of a spread. The long option may require separate action; broker deadlines and post-close price changes matter. [OIC assignment explanation](https://www.optionseducation.org/getcontentasset/75ce7156-87ae-4edf-9c7a-1b0007e4c717/dfc3d011-8f63-43f6-9ed8-4b444333a1d0/understandingassignment_2.pdf).
- Rolling realizes the prior trade's result and opens new exposure; it must be evaluated with its additional premium and costs. [OIC strategy FAQs](https://www.optionseducation.org/referencelibrary/faq/strategies).

Research reviewed November 22, 2026. Provider entitlements remain subject to the connected account.

## Validation

`options-engine.test.ts` covers expiry cash flows, costs, multipliers, coverage, unlimited tails, break-even intervals, a standard pricing reference, put-call parity, boundary conditions, sensitivities and every template. `options-api.test.ts` uses mocked Massive/AI responses to check validation, computed context, credential encryption, caching, rate limits, timestamp labeling and upstream failures. `options-ui.test.ts` checks builder interactions, local persistence, educational panels and chat error/retry behavior. All use the repository's isolated test database schemas.
