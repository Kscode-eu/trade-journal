// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { strategyPlan } from "../src/lib/options-strategies";
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
    createElement("div", null, children),
  LineChart: () => createElement("div", { "data-testid": "chart" }),
  Line: () => null,
  CartesianGrid: () => null,
  ReferenceLine: () => null,
  Tooltip: () => null,
  XAxis: () => null,
  YAxis: () => null,
}));
vi.mock("@/components/ui/tooltip", () => ({
  HoverHint: ({ children }: { children: React.ReactNode }) => children,
}));
const { OptionVisualizer } = await import("../src/components/option-visualizer");
let container: HTMLDivElement, root: Root;
let fetcher: ReturnType<typeof vi.fn>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => values.set(k, v),
    removeItem: (k: string) => values.delete(k),
    clear: () => values.clear(),
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  fetcher = vi.fn(async () => Response.json({ configured: false, source: "saved" }));
  vi.stubGlobal("fetch", fetcher);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const render = () => act(async () => root.render(createElement(OptionVisualizer)));
const button = (text: string) =>
  Array.from(container.querySelectorAll("button")).find((b) => b.textContent?.trim() === text)!;
const click = (text: string) => act(async () => button(text).click());
async function change(
  el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
) {
  await act(async () => {
    const prototype =
      el instanceof HTMLSelectElement
        ? HTMLSelectElement.prototype
        : el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value")!.set!.call(el, value);
    el.dispatchEvent(
      new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }),
    );
  });
}
it("loads a strategy, updates risk and prevents removal of the last leg", async () => {
  await render();
  await change(
    container.querySelector('select[aria-label="Strategy template"]')!,
    "short-straddle",
  );
  await click("Load template");
  expect(container.textContent).toContain("unlimited loss potential");
  await act(async () =>
    container.querySelector<HTMLButtonElement>('[aria-label="Remove leg 2"]')!.click(),
  );
  expect(container.querySelector<HTMLButtonElement>('[aria-label="Remove leg 1"]')!.disabled).toBe(
    true,
  );
});
it("saves and restores custom strategy drafts and named plans", async () => {
  await render();
  await click("Add leg");
  await click("Save strategy");
  expect(JSON.parse(localStorage.getItem("journal-option-plans-v1")!)[0].legs).toHaveLength(3);
  expect(JSON.parse(localStorage.getItem("journal-option-draft-v1")!).legs).toHaveLength(3);
  await act(async () => root.unmount());
  root = createRoot(container);
  await render();
  expect(container.querySelector('[aria-label="Remove leg 3"]')).not.toBeNull();
});
it("recovers from malformed saved drafts", async () => {
  localStorage.setItem("journal-option-draft-v1", "{broken");
  await render();
  expect(container.textContent).toContain("Browser storage is unavailable or invalid");
  expect(container.textContent).toContain("Profit & loss landscape");
});
it("provides scenario guidance and educational sources", async () => {
  await render();
  await click("What if & manage");
  expect(container.textContent).toContain("A short strike is threatened");
  await click("Learn options");
  expect(container.textContent).toContain("Assignment, dividends & expiration");
  expect(
    container.querySelector('a[href="https://optionstrat.com/tutorials/options-builder"]'),
  ).not.toBeNull();
});
it("sends the current scenario to AI, preserves the question on failure, and supports retry", async () => {
  await render();
  await click("Down 10%");
  const input = container.querySelector<HTMLTextAreaElement>("#options-question")!;
  await change(input, "What if this drops further?");
  fetcher.mockResolvedValueOnce(Response.json({ error: "AI is not configured" }, { status: 400 }));
  await act(async () =>
    input.closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  expect(container.textContent).toContain("AI is not configured");
  expect(input.value).toBe("What if this drops further?");
  fetcher.mockResolvedValueOnce(
    Response.json({ answer: "Compare closing the spread with keeping its downside risk." }),
  );
  await act(async () =>
    input.closest("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })),
  );
  const call = fetcher.mock.calls.at(-1)! as unknown as [string, RequestInit];
  const body = JSON.parse(String(call[1].body));
  expect(body.scenario.price).toBe(90);
  expect(body.plan.legs).toHaveLength(2);
  expect(container.textContent).toContain("Compare closing the spread");
  expect(input.value).toBe("");
});
it("recomputes the date horizon when restoring dated Massive legs", async () => {
  const p = strategyPlan();
  p.days = 999;
  p.legs[0]!.quote = {
    ticker: "O:SPY200117C00100000",
    timestamp: "2020-01-16T21:00:00Z",
    expiration: "2020-01-17",
  };
  localStorage.setItem("journal-option-draft-v1", JSON.stringify(p));
  await render();
  expect(JSON.parse(localStorage.getItem("journal-option-draft-v1")!).days).toBe(0);
});
