# Research journal

Open **Research** in the sidebar for the sourced Bravos Research gold study and its four exhibits. **Save study to Notebook** creates an editable copy with the citations and charts. **Start a research note** starts the next study. The same **Research study** template is available in the note editor. Use a dated follow-up rather than rewriting the original forecast.

The dashboard downloads monthly gold, Chinese and US money supply, euro-area and Japanese M2, FX, the US two-year yield, and China’s official bullion holdings. On opening the page, the journal uses an existing download if less than 12 hours old; **Refresh sources** downloads again. A successful refresh writes `research/gold-v1.json` in the journal data directory. If any feed fails, the page identifies the failure and keeps the previous complete download or bundled snapshot. The table and **Download CSV** use the displayed dataset and selected date range. No API keys are needed.

The original study below the dashboard is a frozen December 2026 snapshot. The two CSVs and Markdown are in `apps/web/public/research/gold-china/`. To reproduce the archived figures and statistics from the checked-in inputs, run:

```sh
node apps/web/scripts/gold-china-exhibits.mjs
```

For provenance, the monthly input was extracted from the **Monthly Prices / Gold** column in the [World Bank workbook](https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx) (December 2 vintage) and the [Eastmoney currency-supply report](https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=RPT_ECONOMY_CURRENCY_SUPPLY&columns=REPORT_DATE%2CBASIC_CURRENCY%2CBASIC_CURRENCY_SAME&pageNumber=1&pageSize=500&sortColumns=REPORT_DATE&sortTypes=-1) (through October). Save the workbook and JSON locally and run `python3 scripts/research/gold-china-data.py PINK.xlsx EASTMONEY.json`. Upstream releases can be revised; use the checked-in CSV to reproduce this specific review. The four physical-demand rows are attributed to individual World Gold Council releases in the study.
