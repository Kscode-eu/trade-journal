"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Send, Sparkles } from "lucide-react";
import { Button } from "./ui/button";
import { useAiRequest } from "@/lib/use-ai-request";
import type { OptionPlan } from "@/lib/options-engine";
type Message = { role: "user" | "assistant"; content: string; context?: string };
export function OptionsChat({
  plan,
  scenario,
}: {
  plan: OptionPlan;
  scenario: { price: number; days: number; iv: number };
}) {
  const [history, setHistory] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const request = useAiRequest();
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "nearest" });
  }, [history]);
  async function ask() {
    const q = question.trim();
    if (!q || request.busy) return;
    const context = `${plan.name} · ${plan.symbol} · $${scenario.price.toFixed(2)} · ${scenario.days} days · ${scenario.iv}% IV`;
    await request.run(
      async () => {
        const response = await fetch("/api/ai/options", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan,
            scenario,
            question: q,
            history: history.slice(-10).map(({ role, content, context }) => ({
              role,
              content: context ? `[Snapshot: ${context}]\n${content}` : content,
            })),
          }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Could not reach the AI model.");
        return body.answer as string;
      },
      (answer) => {
        setHistory((h) => [
          ...h,
          { role: "user", content: q, context },
          { role: "assistant", content: answer },
        ]);
        setQuestion("");
      },
    );
  }
  return (
    <aside
      className="flex min-h-[600px] flex-col overflow-hidden rounded-xl border bg-card xl:sticky xl:top-4 xl:h-[calc(100dvh-110px)]"
      aria-label="Options AI chat"
    >
      <div className="border-b p-4">
        <div className="flex items-center gap-2 font-semibold">
          <Sparkles className="size-4 text-brand" /> Strategy assistant
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Your configured AI · current legs & scenario attached
        </p>
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite" role="log">
        {history.length === 0 && (
          <>
            <div className="rounded-lg bg-muted/40 p-4 text-sm leading-relaxed">
              Explore your trade before you commit. Ask about a price move, time decay, or ways to
              reduce exposure.
            </div>
            <div className="space-y-2">
              {[
                "What if price stays sideways and IV falls?",
                "Compare holding, closing and rolling this position.",
                "Explain the biggest risks in my current legs.",
              ].map((q) => (
                <button
                  key={q}
                  className="w-full rounded-lg border p-3 text-left text-xs hover:bg-accent"
                  onClick={() => setQuestion(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        )}
        {history.map((m, i) => (
          <div
            key={i}
            className={
              m.role === "user" ? "rounded-lg bg-accent p-3 text-sm" : "text-sm leading-relaxed"
            }
          >
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {m.role === "user" ? "You" : "Assistant"}
            </p>
            {m.context && <p className="mb-2 text-[10px] text-muted-foreground">{m.context}</p>}
            <div className="space-y-2 break-words [&_a]:text-brand [&_a]:underline [&_li]:ml-4 [&_p]:mb-2 [&_ul]:list-disc">
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>
          </div>
        ))}
        {request.busy && (
          <p className="animate-pulse text-sm text-muted-foreground">Analyzing this snapshot…</p>
        )}
        <div ref={bottom} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
        className="space-y-3 border-t p-4"
      >
        {request.error && (
          <p role="alert" className="text-xs text-destructive">
            {request.error}{" "}
            <Link className="underline" href="/settings">
              AI settings
            </Link>
          </p>
        )}
        <label className="sr-only" htmlFor="options-question">
          Ask about this strategy
        </label>
        <textarea
          id="options-question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={3000}
          disabled={request.busy}
          rows={3}
          className="w-full resize-none rounded-lg border bg-background p-3 text-sm"
          placeholder="What happens if…"
        />
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={request.busy || !history.length}
            onClick={() => setHistory([])}
            className="text-xs text-muted-foreground disabled:opacity-40"
          >
            Clear chat
          </button>
          <Button size="sm" disabled={request.busy || !question.trim()}>
            <Send className="size-3" /> Ask AI
          </Button>
        </div>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Sends this plan, notes and recent chat to your configured provider. Educational scenario
          analysis; no live quotes or order execution.
        </p>
      </form>
    </aside>
  );
}
