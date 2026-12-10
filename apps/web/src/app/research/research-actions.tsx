"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/use-api";
import { researchTemplate } from "@/lib/research-note";

export function ResearchActions({ study }: { study: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function create(copy: boolean) {
    setSaving(true);
    setError("");
    try {
      const { id } = await postJson<{ id: string }>("/api/notes", {
        title: copy ? "Does China’s money supply lead gold?" : "New research study",
        content: copy ? study : researchTemplate,
        tags: copy ? ["research", "gold", "China"] : ["research"],
      });
      router.push(`/notebook?note=${encodeURIComponent(id)}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      setError(
        /database_url|failed query|econnrefused/i.test(message)
          ? "Notebook could not reach the journal database. Check that PostgreSQL is running and DATABASE_URL is configured, then retry."
          : message || "Could not create the research note.",
      );
      setSaving(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <Button size="sm" disabled={saving} onClick={() => void create(true)}>
        Save study to Notebook
      </Button>
      <Button variant="outline" size="sm" disabled={saving} onClick={() => void create(false)}>
        Start a research note
      </Button>
      {error && (
        <span role="alert" className="text-sm text-destructive">
          {error}{" "}
          <a href="/research/gold-china/study.md" download className="underline">
            Download the study as Markdown
          </a>
        </span>
      )}
    </div>
  );
}
