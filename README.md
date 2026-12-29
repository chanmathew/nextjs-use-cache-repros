# Next.js 16 `"use cache"` Cache Handler Reproductions

Minimal standalone reproductions for three `"use cache"` handler bugs verified on `next@16.5.3` (and `canary`):

```sh
npm install
npm run repro:update-tags      # Default handler updateTags() Math.round() rounds expiredAt into the future
npm run repro:tiered-reconcile # createTieredCacheHandler reconcileFrontFromBacking() evicts/clobbers newer set()
npm run repro:concurrent-set   # Default handler concurrent set() stale overwrite & pendingSets.delete() clobber
```
