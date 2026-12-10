import { handler, ok } from "@/server/api";
import { setSetting } from "@/server/settings";
import { getWorkspace, parseWorkspace } from "@/server/workspace";

export const GET = handler(async () => ok(await getWorkspace()));
export const PUT = handler(async (request: Request) => {
  const value = parseWorkspace(await request.json());
  await setSetting("workspace", JSON.stringify(value));
  return ok(value);
});
