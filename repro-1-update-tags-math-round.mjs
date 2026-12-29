import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createDefaultCacheHandler } = require("next/dist/server/lib/cache-handlers/default");

const handler = createDefaultCacheHandler(1024 * 1024);
const makeEntry = (ts) => ({
  value: new ReadableStream({
    start(c) {
      c.enqueue(new Uint8Array([1]));
      c.close();
    },
  }),
  tags: ["product"],
  stale: 60,
  revalidate: 60,
  expire: 300,
  timestamp: ts,
});

let staleHits = 0;
for (let i = 0; i < 40; i++) {
  const ts = performance.timeOrigin + performance.now() - 10;
  await handler.set("k", Promise.resolve(makeEntry(ts)));
  await handler.updateTags(["product"]);
  const hit = await handler.get("k");
  if (hit) {
    staleHits++;
    await hit.value.cancel();
  }
  await new Promise((r) => setTimeout(r, 1));
}
console.log({ staleHits, total: 40 });
