import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createDefaultCacheHandler } = require("next/dist/server/lib/cache-handlers/default");

const defer = () => {
  let resolve;
  return { promise: new Promise((r) => (resolve = r)), resolve };
};
const makeEntry = (v, ts) => ({
  value: new ReadableStream({
    start(c) {
      c.enqueue(new Uint8Array([v]));
      c.close();
    },
  }),
  tags: [],
  stale: 60,
  revalidate: 60,
  expire: 300,
  timestamp: ts,
});
const readVal = async (e) => e && (await e.value.getReader().read()).value?.[0];
const t0 = performance.timeOrigin + performance.now();

// 1. Out-of-order completion: older v1 overwrites newer v2 (default.ts:181)
{
  const h = createDefaultCacheHandler(1024 * 1024);
  const d1 = defer();
  const d2 = defer();
  const p1 = h.set("k", d1.promise);
  const p2 = h.set("k", d2.promise);
  d2.resolve(makeEntry(2, t0 + 100));
  await p2;
  d1.resolve(makeEntry(1, t0));
  await p1;
  console.log("1. after out-of-order sets (expected 2):", await readVal(await h.get("k")));
}

// 2. Earlier set clears newer set's pendingSets entry (default.ts:195)
{
  const h = createDefaultCacheHandler(1024 * 1024);
  const a1 = defer();
  const a2 = defer();
  const s1 = h.set("k", a1.promise);
  const s2 = h.set("k", a2.promise);
  a1.resolve(makeEntry(1, t0));
  await s1;
  const gotWhileS2Pending = await readVal(await h.get("k"));
  a2.resolve(makeEntry(2, t0 + 100));
  await s2;
  console.log("2. get while s2 pending (expected to await 2):", gotWhileS2Pending);
}
