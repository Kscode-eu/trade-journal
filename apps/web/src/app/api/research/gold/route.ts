import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { dataDir } from "@/db";
import { handler, ok, bad } from "@/server/api";
import { downloadGoldData } from "@/server/gold-feed";
import type { ResearchData } from "@/lib/gold-dashboard";

export const dynamic = "force-dynamic";
let pending: Promise<ResearchData> | undefined;
async function load(force: boolean) {
  const dir = path.join(dataDir(), "research");
  const file = path.join(dir, "gold-v1.json");
  let saved: ResearchData | undefined;
  try {
    saved = JSON.parse(await readFile(file, "utf8"));
    if (!saved?.rows?.length || !saved.sources?.length) saved = undefined;
  } catch {
    /* No readable local download yet. */
  }
  if (!force && saved && Date.now() - Date.parse(saved.downloaded) < 12 * 3600_000)
    return ok({ dataset: saved, status: "Local download" });
  try {
    pending ??= (async () => {
      const dataset = await downloadGoldData();
      await mkdir(dir, { recursive: true });
      const tmp = `${file}.${randomUUID()}.tmp`;
      await writeFile(tmp, JSON.stringify(dataset));
      await rename(tmp, file);
      return dataset;
    })().finally(() => {
      pending = undefined;
    });
    return ok({ dataset: await pending, status: "Downloaded from sources" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Refresh failed";
    return saved
      ? ok({ dataset: saved, status: `Refresh failed · showing previous download. ${message}` })
      : bad(message, 503);
  }
}
export const GET = handler(() => load(false));
export const POST = handler(() => load(true));
