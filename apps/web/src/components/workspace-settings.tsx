"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { defaults, pages, ranges, type PagePath, type Workspace } from "@/lib/workspace";
import { postJson } from "@/lib/use-api";
import { useWorkspace, workspaceUrl } from "./workspace-provider";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { OptionSelect } from "./ui/option-select";
import { ThemeToggle } from "./theme";
import { PrivacyToggle } from "./privacy";

export function WorkspaceSettings() {
  const { preferences, ready, error, refresh } = useWorkspace();
  const [draft, setDraft] = useState<Workspace | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const value = draft ?? preferences;
  const { order, hidden } = value.sidebar;
  function edit(changes: Partial<Workspace>) {
    setDraft({ ...value, ...changes });
    setMessage("");
  }
  function move(from: number, to: number) {
    if (from < 0 || from === to || to < 0 || to >= order.length) return;
    const next = [...order];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    edit({ sidebar: { order: next, hidden } });
  }
  async function save() {
    setSaving(true);
    try {
      await postJson(workspaceUrl, value, "PUT");
      refresh();
      setDraft(null);
      setMessage("Workspace saved.");
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not save your workspace.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="space-y-4">
      {error && (
        <p role="alert" className="text-sm">
          {error}{" "}
          <button className="underline" onClick={refresh}>
            Retry
          </button>
        </p>
      )}
      {!ready && !error && <p role="status">Loading workspace…</p>}
      <fieldset disabled={!ready || saving} className="min-w-0 space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Dashboard & reports</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={value.showNews}
                onChange={(e) => edit({ showNews: e.target.checked })}
              />
              Show the macro news countdown on the dashboard
            </label>
            <div className="space-y-1">
              <label htmlFor="workspace-impact" className="font-medium">
                News impact level
              </label>
              <OptionSelect
                id="workspace-impact"
                value={value.impact}
                onValueChange={(impact) => edit({ impact: impact as Workspace["impact"] })}
              >
                <option value="High">High only</option>
                <option value="Medium">Medium and high</option>
                <option value="Low">All levels: low, medium and high</option>
              </OptionSelect>
              <p className="text-xs text-muted-foreground">
                Filters the countdown and daily count. Macro news still lists the full US schedule.
              </p>
            </div>
            <div className="space-y-1">
              <label htmlFor="workspace-range" className="font-medium">
                Default journal date range
              </label>
              <OptionSelect
                id="workspace-range"
                value={value.range}
                onValueChange={(range) => edit({ range: range as Workspace["range"] })}
              >
                {ranges.map((range) => (
                  <option key={range} value={range}>
                    {range === "all"
                      ? "All time"
                      : range === "ytd"
                        ? "Year to date"
                        : `Last ${parseInt(range)} days`}
                  </option>
                ))}
              </OptionSelect>
              <p className="text-xs text-muted-foreground">
                Applies to pages with date filters. A date range you select or open from a link
                takes priority.
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Sidebar pages</CardTitle>
            <p className="text-sm text-muted-foreground">
              Drag a handle or use the arrows to reorder. Uncheck a page to hide its shortcut.
              Settings stays pinned at the bottom.
            </p>
          </CardHeader>
          <CardContent>
            <ol className="divide-y">
              {order.map((path, i) => {
                const label = pages[path as PagePath];
                return (
                  <li
                    key={path}
                    className="flex items-center gap-2 py-1"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (!saving && ready)
                        move(
                          order.indexOf(e.dataTransfer.getData("application/x-journal-page")),
                          i,
                        );
                    }}
                  >
                    <span
                      draggable={ready && !saving}
                      onDragStart={(e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("application/x-journal-page", path);
                      }}
                      className="cursor-grab p-1 text-muted-foreground"
                      aria-hidden="true"
                    >
                      <GripVertical className="size-4" />
                    </span>
                    <label className="flex flex-1 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!hidden.includes(path)}
                        onChange={(e) =>
                          edit({
                            sidebar: {
                              order,
                              hidden: e.target.checked
                                ? hidden.filter((p) => p !== path)
                                : [...hidden, path],
                            },
                          })
                        }
                      />
                      {label}
                    </label>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === 0}
                      onClick={() => move(i, i - 1)}
                      aria-label={`Move ${label} up`}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === order.length - 1}
                      onClick={() => move(i, i + 1)}
                      aria-label={`Move ${label} down`}
                    >
                      <ArrowDown />
                    </Button>
                  </li>
                );
              })}
            </ol>
            <Button
              className="mt-2"
              variant="outline"
              onClick={() => edit({ sidebar: defaults.sidebar })}
            >
              Restore default sidebar
            </Button>
          </CardContent>
        </Card>
        <div className="sticky bottom-2 z-10 flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 shadow-sm">
          <Button disabled={!draft || saving} onClick={save}>
            {saving ? "Saving…" : "Save workspace"}
          </Button>
          {draft && (
            <Button
              variant="ghost"
              onClick={() => {
                setDraft(null);
                setMessage("");
              }}
            >
              Discard changes
            </Button>
          )}
          <span role="status" className="text-sm">
            {message || (draft ? "Unsaved changes" : "")}
          </span>
        </div>
      </fieldset>
      <Card>
        <CardHeader>
          <CardTitle>Appearance & privacy</CardTitle>
          <p className="text-sm text-muted-foreground">
            These controls apply immediately and are saved in this browser.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <div>
            <ThemeToggle />
          </div>
          <PrivacyToggle />
        </CardContent>
      </Card>
    </div>
  );
}
