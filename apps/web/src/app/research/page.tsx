import { readFile } from "node:fs/promises";
import path from "node:path";
import { Markdown } from "@/components/rich-editor";
import { ResearchActions } from "./research-actions";
import { GoldDashboard } from "./gold-dashboard";
import seed from "../../../public/research/gold-china/download.json";

export default async function ResearchPage() {
  const study = await readFile(
    path.join(process.cwd(), "public/research/gold-china/study.md"),
    "utf8",
  );
  return (
    <article className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-8">
      <header className="space-y-2 border-b pb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Research journal · Study 01
        </p>
        <h1 className="text-2xl font-semibold">Does China’s money supply lead gold?</h1>
        <p className="text-sm text-muted-foreground">
          A test of Bravos Research’s three-month forecast · December 2026
        </p>
        <ResearchActions study={study} />
      </header>
      <GoldDashboard seed={seed} />
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer font-semibold">
          Original study · claim checks, sources and forecast to review
        </summary>
        <Markdown>{study}</Markdown>
      </details>
    </article>
  );
}
