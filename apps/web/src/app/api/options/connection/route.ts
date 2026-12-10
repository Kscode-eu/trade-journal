import { handler, ok } from "@/server/api";
import { massiveStatus, saveMassiveKey } from "@/server/massive-options";
export const GET = handler(async () => ok(await massiveStatus()));
export const PUT = handler(async (request: Request) => {
  const body = await request.json();
  await saveMassiveKey(body?.key);
  return ok(await massiveStatus());
});
