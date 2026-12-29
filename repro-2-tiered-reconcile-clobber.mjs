import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";

globalThis.AsyncLocalStorage ??= AsyncLocalStorage;
const require = createRequire(import.meta.url);
const { createDefaultCacheHandler } = require("next/dist/server/lib/cache-handlers/default");
const { createTieredCacheHandler } = require("next/dist/server/use-cache/tiered-cache-handler");
const { workAsyncStorage } = require("next/dist/server/app-render/work-async-storage.external");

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

// Case A: reconcile sees missing/purged backing and evicts newer set(v2) from front
{
  let releaseBackingGet;
  const backing = {
    get: () => new Promise((r) => { releaseBackingGet = r; }),
    set: async () => {},
  };
  const front = createDefaultCacheHandler(1024 * 1024);
  const tiered = createTieredCacheHandler(front, backing);

  await tiered.set("k", Promise.resolve(makeEntry(1, t0)));
  const store = { pendingRevalidateWrites: [] };
  await workAsyncStorage.run(store, () => tiered.get("k", []));

  await tiered.set("k", Promise.resolve(makeEntry(2, t0 + 100)));
  releaseBackingGet(undefined);
  await Promise.all(store.pendingRevalidateWrites);
  console.log("Case A — front after reconcile (expected 2):", await readVal(await front.get("k")));
}

// Case B: reconcile sees older v2 in backing and rolls front back from newer v3 to v2
{
  let releaseBackingGet;
  const backing = {
    get: () => new Promise((r) => { releaseBackingGet = r; }),
    set: async () => {},
  };
  const front = createDefaultCacheHandler(1024 * 1024);
  const tiered = createTieredCacheHandler(front, backing);

  await tiered.set("k", Promise.resolve(makeEntry(1, t0)));
  const store = { pendingRevalidateWrites: [] };
  await workAsyncStorage.run(store, () => tiered.get("k", []));

  await tiered.set("k", Promise.resolve(makeEntry(3, t0 + 100)));
  releaseBackingGet(makeEntry(2, t0 + 50));
  await Promise.all(store.pendingRevalidateWrites);
  console.log("Case B — front after reconcile (expected 3):", await readVal(await front.get("k")));
}
