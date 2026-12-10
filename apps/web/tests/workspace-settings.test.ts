import { expect, it } from "vitest";
import { defaults } from "../src/lib/workspace";
import { GET, PUT } from "../src/app/api/settings/workspace/route";

it("persists sidebar and dashboard choices and rejects attempts to hide Settings", async () => {
  const put = (body: unknown) =>
    PUT(
      new Request("http://localhost/api/settings/workspace", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    );
  expect(await (await GET()).json()).toEqual(defaults);
  const changes = {
    ...defaults,
    impact: "High",
    range: "7d",
    sidebar: { order: ["/calendar"], hidden: ["/macro-news"] },
  };
  expect((await put(changes)).status).toBe(200);
  const saved = await (await GET()).json();
  expect(saved).toMatchObject({
    impact: "High",
    range: "7d",
    sidebar: { hidden: ["/macro-news"] },
  });
  expect(saved.sidebar.order).toEqual([
    "/calendar",
    ...defaults.sidebar.order.filter((p) => p !== "/calendar"),
  ]);
  expect((await put({ ...changes, sidebar: { order: [], hidden: ["/settings"] } })).status).toBe(
    400,
  );
  expect((await put({ ...changes, impact: ["High"] })).status).toBe(400);
  expect(await (await GET()).json()).toEqual(saved);
});
