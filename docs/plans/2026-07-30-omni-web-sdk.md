# Aslan Omni Web SDK (`@belkouche/omni-web`) Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A framework-agnostic, cloud-transport Omni SDK for web (Node + browser + Next.js), plus a Next.js example app that runs a real payment against the Omni emulator via staging.

**Architecture:** Port the RN SDK's **cloud path only** (pure `fetch`/JSON, no native deps). Drop LAN/UDP/HMAC/secure-storage. Ship an npm package (`package/`) built with `tsup` (ESM+CJS+d.ts), a React hooks subpath, a Next.js 15 example app (`example-next/`) that routes pairing/pay through server routes so the merchant apiKey stays server-side, and an automated E2E (`e2e/`) that drives the emulator exactly like `aslan-omni-react-native`'s `cloud_test.mjs`.

**Tech Stack:** TypeScript 5, tsup, Vitest, Next.js 15 (App Router), Node ≥18 `fetch`.

**Repo root:** `/Users/belkouche/Projects/aslan/aslan-omni-web`

**Source of truth:** ported files come from `/Users/belkouche/Projects/aslan/aslan-omni-react-native/src/`. The cloud API base for staging is `https://staging-api.aslanpay.ma/omni`.

---

## File structure

```
aslan-omni-web/
  package/
    src/
      types.ts            # ported, cloud-only OmniTarget
      errors.ts           # ported verbatim
      http.ts             # ported verbatim
      tokenStore.ts       # MemoryTokenStore + TokenStore iface only (no RN secure backend)
      pairing.ts          # pairCloud only
      transport/
        Transport.ts      # ported verbatim
        CloudTransport.ts # ported verbatim
      OmniClient.ts       # cloud-only client
      hooks/
        useOmniPayment.ts # ported verbatim (pure React)
        index.ts
      index.ts            # core exports (no React)
    package.json  tsconfig.json  tsup.config.ts  vitest.config.ts
  example-next/
    app/
      api/pair/route.ts   # POST { pairingCode } -> demo-token or pairCloud, server-side
      api/pay/route.ts    # POST { amountCents, ref } -> pay
      page.tsx            # client UI
    package.json  next.config.mjs  tsconfig.json
  e2e/
    cloud_test.mjs        # Node E2E vs staging + emulator
  README.md
```

---

## Task 1: Scaffold the package

**Files:**
- Create: `package/package.json`, `package/tsconfig.json`, `package/tsup.config.ts`, `package/vitest.config.ts`

- [ ] **Step 1: Write `package/package.json`**

```json
{
  "name": "@belkouche/omni-web",
  "version": "1.0.0",
  "description": "Web/Next.js SDK to take card payments on an Aslan Omni terminal (cloud transport).",
  "license": "MIT",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js", "require": "./dist/index.cjs" },
    "./react": { "types": "./dist/hooks/index.d.ts", "import": "./dist/hooks/index.js", "require": "./dist/hooks/index.cjs" }
  },
  "files": ["dist"],
  "engines": { "node": ">=18" },
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "peerDependencies": { "react": ">=18" },
  "peerDependenciesMeta": { "react": { "optional": true } },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^18.3.0",
    "react": "^18.3.0",
    "tsup": "^8.3.0",
    "typescript": "^5.6.0",
    "vitest": "^2.1.0"
  }
}
```

- [ ] **Step 2: Write `package/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM"],
    "strict": true,
    "declaration": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "types": ["node"],
    "jsx": "react-jsx"
  },
  "include": ["src"]
}
```

- [ ] **Step 3: Write `package/tsup.config.ts`**

```ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', 'hooks/index': 'src/hooks/index.ts' },
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
});
```

- [ ] **Step 4: Write `package/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
```

- [ ] **Step 5: Install and verify tooling**

Run: `cd package && npm install`
Expected: installs without error; `npx tsc --noEmit` runs (no source yet → no errors).

- [ ] **Step 6: Commit**

```bash
cd /Users/belkouche/Projects/aslan/aslan-omni-web
git init -q 2>/dev/null; git add package/package.json package/tsconfig.json package/tsup.config.ts package/vitest.config.ts
git commit -q -m "chore: scaffold @belkouche/omni-web package"
```

---

## Task 2: Port the leaf modules (errors, http, types)

**Files:**
- Create: `package/src/errors.ts`, `package/src/http.ts`, `package/src/types.ts`
- Test: `package/src/errors.test.ts`, `package/src/types.test.ts`

- [ ] **Step 1: Copy `errors.ts` verbatim** from `aslan-omni-react-native/src/errors.ts` (30 lines, no changes — it's platform-neutral).

- [ ] **Step 2: Copy `http.ts` verbatim** from `aslan-omni-react-native/src/http.ts`. It already takes `fetchImpl` and uses `AbortController`/`setTimeout` (all available in Node 18+/browsers). No changes.

- [ ] **Step 3: Write `types.ts` — cloud-only variant.** Same as RN `types.ts` but drop LAN from the unions:

```ts
export type OmniTarget = { mode: 'cloud'; deviceId: string; merchantName?: string };

export interface PairResult { target: OmniTarget; }

export interface PayRequest {
  ref: string;            // idempotency key, max 40 chars
  amountCents: number;
  cashierId?: string;
  tillId?: string;
  description?: string;
}

export interface ReversalRequest { ref: string; originalRef: string; stan: string; }

export type PayStatus = 'approved' | 'declined' | 'cancelled' | 'timeout' | 'reversed';

export interface PayResult {
  status: PayStatus;
  ref: string;
  responseCode?: string;
  responseMessage?: string;
  authNumber?: string;
  stan?: string;
  rrn?: string;
  cardNumber?: string;
  cardScheme?: string;
  terminalId?: string;
  merchantId?: string;
  transactionDate?: string;
  transactionTime?: string;
  amountCents?: number;
}

export type PosInfo = { kind: 'cloud'; deviceId: string; merchantName?: string; connected: boolean; active: boolean };

export const isApproved = (r: PayResult): boolean => r.status === 'approved';
export const isDeclined = (r: PayResult): boolean => r.status === 'declined';
export const isCancelled = (r: PayResult): boolean => r.status === 'cancelled';
export const isTimeout = (r: PayResult): boolean => r.status === 'timeout';
export const isReversed = (r: PayResult): boolean => r.status === 'reversed';
```

- [ ] **Step 4: Write `types.test.ts`** — status guards:

```ts
import { describe, it, expect } from 'vitest';
import { isApproved, isDeclined, isReversed, type PayResult } from './types';

const mk = (status: PayResult['status']): PayResult => ({ status, ref: 'r' });

describe('status guards', () => {
  it('classifies status', () => {
    expect(isApproved(mk('approved'))).toBe(true);
    expect(isDeclined(mk('declined'))).toBe(true);
    expect(isReversed(mk('reversed'))).toBe(true);
    expect(isApproved(mk('declined'))).toBe(false);
  });
});
```

- [ ] **Step 5: Write `errors.test.ts`** — status mapping:

```ts
import { describe, it, expect } from 'vitest';
import { OmniError, errorFromHttpStatus } from './errors';

describe('errorFromHttpStatus', () => {
  it('maps known statuses', () => {
    expect(errorFromHttpStatus(401, '').code).toBe('Unauthorized');
    expect(errorFromHttpStatus(404, '').code).toBe('NotFound');
    expect(errorFromHttpStatus(409, '').code).toBe('Conflict');
    expect(errorFromHttpStatus(503, '').code).toBe('TerminalNotConnected');
    expect(errorFromHttpStatus(500, '').code).toBe('ProtocolError');
  });
  it('is an OmniError', () => {
    expect(errorFromHttpStatus(401, 'x')).toBeInstanceOf(OmniError);
  });
});
```

- [ ] **Step 6: Run tests**

Run: `cd package && npx vitest run`
Expected: PASS (errors + types).

- [ ] **Step 7: Commit**

```bash
git add package/src/errors.ts package/src/http.ts package/src/types.ts package/src/errors.test.ts package/src/types.test.ts
git commit -q -m "feat: port errors, http, types (cloud-only)"
```

---

## Task 3: Port tokenStore (memory only) + pairing (cloud only)

**Files:**
- Create: `package/src/tokenStore.ts`, `package/src/pairing.ts`
- Test: `package/src/tokenStore.test.ts`, `package/src/pairing.test.ts`

- [ ] **Step 1: Write `tokenStore.ts`** — keep the `StoredCredential`/`TokenStore` interfaces and `MemoryTokenStore`; drop LAN fields and the RN secure backend. There is NO `createDefaultTokenStore` (web apps supply their own persistence):

```ts
import type { OmniTarget } from './types';

export interface StoredCredential {
  target: OmniTarget;
  apiKey?: string;
  merchantId?: string;
  merchantName?: string;
  pairedAt: string;
}

export interface TokenStore {
  get(key: string): Promise<StoredCredential | null>; // key = deviceId
  set(key: string, cred: StoredCredential): Promise<void>;
  remove(key: string): Promise<void>;
  list(): Promise<StoredCredential[]>;
}

/** In-memory store — default. For persistence, implement TokenStore over your own storage. */
export class MemoryTokenStore implements TokenStore {
  private readonly map = new Map<string, StoredCredential>();
  async get(key: string) { return this.map.get(key) ?? null; }
  async set(key: string, cred: StoredCredential) { this.map.set(key, cred); }
  async remove(key: string) { this.map.delete(key); }
  async list() { return Array.from(this.map.values()); }
}
```

- [ ] **Step 2: Write `pairing.ts`** — `pairCloud` + `asPairingFailure` only (drop `pairLan`, `assertIpLiteral`, `randomHex` import):

```ts
import type { OmniTarget } from './types';
import { OmniError } from './errors';
import { httpJson } from './http';
import type { TokenStore } from './tokenStore';

export async function pairCloud(
  ctx: { store: TokenStore; fetchImpl: typeof fetch; timeoutMs: number; cloudBaseUrl: string },
  opts: { pairingCode: string },
): Promise<OmniTarget> {
  const res = await httpJson<{ deviceId: string; merchantId: string; merchantName: string; apiKey: string }>({
    fetchImpl: ctx.fetchImpl, url: `${ctx.cloudBaseUrl}/cloud/pair`, method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pairingCode: opts.pairingCode }),
    timeoutMs: ctx.timeoutMs,
  }).catch((e) => { throw asPairingFailure(e); });

  const target: OmniTarget = { mode: 'cloud', deviceId: res.deviceId, merchantName: res.merchantName };
  await ctx.store.set(res.deviceId, {
    target, apiKey: res.apiKey, merchantId: res.merchantId, merchantName: res.merchantName,
    pairedAt: new Date().toISOString(),
  });
  return target;
}

function asPairingFailure(e: unknown): OmniError {
  if (e instanceof OmniError && (e.code === 'NotFound' || e.httpStatus === 400 || e.httpStatus === 404)) {
    return new OmniError('PairingFailed', e.message, e.httpStatus);
  }
  return e instanceof OmniError ? e : new OmniError('PairingFailed', String(e));
}
```

- [ ] **Step 3: Write `tokenStore.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { MemoryTokenStore } from './tokenStore';

describe('MemoryTokenStore', () => {
  it('round-trips credentials', async () => {
    const s = new MemoryTokenStore();
    const cred = { target: { mode: 'cloud' as const, deviceId: 'd1' }, apiKey: 'k', pairedAt: 'now' };
    await s.set('d1', cred);
    expect(await s.get('d1')).toEqual(cred);
    expect(await s.list()).toHaveLength(1);
    await s.remove('d1');
    expect(await s.get('d1')).toBeNull();
  });
});
```

- [ ] **Step 4: Write `pairing.test.ts`** — a fake `fetchImpl` returning the pair response, asserting the target + stored credential:

```ts
import { describe, it, expect } from 'vitest';
import { pairCloud } from './pairing';
import { MemoryTokenStore } from './tokenStore';
import { OmniError } from './errors';

const okFetch: typeof fetch = async () =>
  new Response(JSON.stringify({ deviceId: 'dev1', merchantId: 'm1', merchantName: 'Shop', apiKey: 'sk_x' }), { status: 200 });

describe('pairCloud', () => {
  it('pairs and stores the credential', async () => {
    const store = new MemoryTokenStore();
    const target = await pairCloud({ store, fetchImpl: okFetch, timeoutMs: 5000, cloudBaseUrl: 'http://x/omni' }, { pairingCode: 'ABCD1234' });
    expect(target).toEqual({ mode: 'cloud', deviceId: 'dev1', merchantName: 'Shop' });
    expect((await store.get('dev1'))?.apiKey).toBe('sk_x');
  });

  it('maps 404 to PairingFailed', async () => {
    const notFound: typeof fetch = async () => new Response('nope', { status: 404 });
    await expect(pairCloud({ store: new MemoryTokenStore(), fetchImpl: notFound, timeoutMs: 5000, cloudBaseUrl: 'http://x/omni' }, { pairingCode: 'BAD' }))
      .rejects.toMatchObject({ code: 'PairingFailed' });
  });
});
```

- [ ] **Step 5: Run tests**

Run: `cd package && npx vitest run`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add package/src/tokenStore.ts package/src/pairing.ts package/src/tokenStore.test.ts package/src/pairing.test.ts
git commit -q -m "feat: port MemoryTokenStore and pairCloud"
```

---

## Task 4: Port the CloudTransport

**Files:**
- Create: `package/src/transport/Transport.ts`, `package/src/transport/CloudTransport.ts`
- Test: `package/src/transport/CloudTransport.test.ts`

- [ ] **Step 1: Copy `transport/Transport.ts` verbatim** from RN (8 lines — the `Transport` interface).

- [ ] **Step 2: Copy `transport/CloudTransport.ts` verbatim** from RN (90 lines). It is pure `fetch`/`httpJson` — no changes needed.

- [ ] **Step 3: Write `CloudTransport.test.ts`** — capture the request each method makes and assert the mapping:

```ts
import { describe, it, expect } from 'vitest';
import { CloudTransport } from './CloudTransport';

function fakeFetch(response: unknown, status = 200) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const impl: typeof fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(response), { status });
  };
  return { impl, calls };
}

const cfg = (impl: typeof fetch) => ({ baseUrl: 'http://x/omni', apiKey: 'sk', deviceId: 'd', timeoutMs: 5000, fetchImpl: impl });

describe('CloudTransport', () => {
  it('pay posts to /cloud/pay with bearer auth and maps txDate/txTime', async () => {
    const { impl, calls } = fakeFetch({ status: 'approved', authNumber: 'A1', stan: 'S1', txDate: '30/07/2026', txTime: '10:00:00' });
    const t = new CloudTransport(cfg(impl));
    const r = await t.pay({ ref: 'ORDER-1', amountCents: 1000 });
    expect(calls[0].url).toBe('http://x/omni/cloud/pay');
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer sk');
    expect(r.status).toBe('approved');
    expect(r.ref).toBe('ORDER-1');
    expect(r.transactionDate).toBe('30/07/2026');
  });

  it('listPos maps devices', async () => {
    const { impl } = fakeFetch({ devices: [{ deviceId: 'd1', merchantName: 'Shop', connected: true, active: true }] });
    const t = new CloudTransport(cfg(impl));
    const list = await t.listPos();
    expect(list[0]).toMatchObject({ kind: 'cloud', deviceId: 'd1', connected: true });
  });

  it('reverse posts to /cloud/reverse', async () => {
    const { impl, calls } = fakeFetch({ status: 'reversed' });
    const t = new CloudTransport(cfg(impl));
    const r = await t.reverse({ ref: 'V1', originalRef: 'ORDER-1', stan: 'S1' });
    expect(calls[0].url).toBe('http://x/omni/cloud/reverse');
    expect(r.status).toBe('reversed');
  });
});
```

- [ ] **Step 4: Run tests**

Run: `cd package && npx vitest run`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package/src/transport
git commit -q -m "feat: port CloudTransport"
```

---

## Task 5: Cloud-only OmniClient + barrel exports

**Files:**
- Create: `package/src/OmniClient.ts`, `package/src/index.ts`, `package/src/hooks/useOmniPayment.ts`, `package/src/hooks/index.ts`
- Test: `package/src/OmniClient.test.ts`

- [ ] **Step 1: Write `OmniClient.ts`** — cloud-only. No LAN transport, no discovery, default base is the staging omni URL:

```ts
import type { OmniTarget, PayRequest, PayResult, ReversalRequest, PosInfo } from './types';
import { OmniError } from './errors';
import { type TokenStore, MemoryTokenStore } from './tokenStore';
import { CloudTransport } from './transport/CloudTransport';
import type { Transport } from './transport/Transport';
import { pairCloud } from './pairing';

export interface OmniClientOptions {
  tokenStore?: TokenStore;
  cloudBaseUrl?: string;
  payTimeoutMs?: number;
  defaultTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class OmniClient {
  private readonly store: TokenStore;
  private readonly cloudBaseUrl: string;
  private readonly payTimeoutMs: number;
  private readonly defaultTimeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: OmniClientOptions = {}) {
    this.store = opts.tokenStore ?? new MemoryTokenStore();
    this.cloudBaseUrl = opts.cloudBaseUrl ?? 'https://api.aslanpay.ma/omni';
    this.payTimeoutMs = opts.payTimeoutMs ?? 95000;
    this.defaultTimeoutMs = opts.defaultTimeoutMs ?? 10000;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async getTargets(): Promise<OmniTarget[]> {
    return (await this.store.list()).map((c) => c.target);
  }

  pairCloud(opts: { pairingCode: string }): Promise<OmniTarget> {
    return pairCloud(
      { store: this.store, fetchImpl: this.fetchImpl, timeoutMs: this.defaultTimeoutMs, cloudBaseUrl: this.cloudBaseUrl },
      opts,
    );
  }

  private async transportFor(target: OmniTarget, timeoutMs: number): Promise<Transport> {
    const cred = await this.store.get(target.deviceId);
    if (!cred) throw new OmniError('NotFound', `No stored credential for ${target.deviceId}`);
    if (!cred.apiKey) throw new OmniError('Unauthorized', 'Cloud credential missing apiKey — re-pair');
    return new CloudTransport({
      baseUrl: this.cloudBaseUrl, apiKey: cred.apiKey, deviceId: target.deviceId,
      timeoutMs, fetchImpl: this.fetchImpl,
    });
  }

  pay(target: OmniTarget, req: PayRequest): Promise<PayResult> {
    return this.transportFor(target, this.payTimeoutMs).then((t) => t.pay(req));
  }
  reverse(target: OmniTarget, req: ReversalRequest): Promise<PayResult> {
    return this.transportFor(target, this.payTimeoutMs).then((t) => t.reverse(req));
  }
  listPos(target: OmniTarget): Promise<PosInfo[]> {
    return this.transportFor(target, this.defaultTimeoutMs).then((t) => t.listPos());
  }
  revokePos(target: OmniTarget, id: string): Promise<void> {
    return this.transportFor(target, this.defaultTimeoutMs).then((t) => t.revokePos(id));
  }
}
```

- [ ] **Step 2: Copy `hooks/useOmniPayment.ts` verbatim** from RN (40 lines, pure React). Add `hooks/index.ts`:

```ts
export { useOmniPayment, paymentReducer, initialPaymentState } from './useOmniPayment';
```

- [ ] **Step 3: Write `index.ts`** — core exports (NO React, so non-React consumers don't pull it):

```ts
export { OmniClient } from './OmniClient';
export type { OmniClientOptions } from './OmniClient';
export { OmniError } from './errors';
export type { OmniErrorCode } from './errors';
export { isApproved, isDeclined, isCancelled, isTimeout, isReversed } from './types';
export type { OmniTarget, PairResult, PayRequest, PayResult, PayStatus, ReversalRequest, PosInfo } from './types';
export { MemoryTokenStore } from './tokenStore';
export type { TokenStore, StoredCredential } from './tokenStore';
export { pairCloud } from './pairing';
```

- [ ] **Step 4: Write `OmniClient.test.ts`** — full pair→pay flow through a fake fetch keyed by URL:

```ts
import { describe, it, expect } from 'vitest';
import { OmniClient } from './OmniClient';
import { MemoryTokenStore } from './tokenStore';

function routedFetch(): typeof fetch {
  return async (url) => {
    const u = String(url);
    if (u.endsWith('/cloud/pair'))
      return new Response(JSON.stringify({ deviceId: 'dev1', merchantId: 'm1', merchantName: 'Shop', apiKey: 'sk_x' }), { status: 200 });
    if (u.endsWith('/cloud/pay'))
      return new Response(JSON.stringify({ status: 'approved', authNumber: 'A1', stan: 'S1' }), { status: 200 });
    return new Response('not found', { status: 404 });
  };
}

describe('OmniClient (cloud)', () => {
  it('pairs then pays', async () => {
    const omni = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: 'http://x/omni', fetchImpl: routedFetch() });
    const target = await omni.pairCloud({ pairingCode: 'ABCD1234' });
    expect(target.mode).toBe('cloud');
    const r = await omni.pay(target, { ref: 'ORDER-1', amountCents: 1000 });
    expect(r.status).toBe('approved');
    expect(r.authNumber).toBe('A1');
  });

  it('pay without pairing throws NotFound', async () => {
    const omni = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: 'http://x/omni', fetchImpl: routedFetch() });
    await expect(omni.pay({ mode: 'cloud', deviceId: 'ghost' }, { ref: 'r', amountCents: 100 }))
      .rejects.toMatchObject({ code: 'NotFound' });
  });
});
```

- [ ] **Step 5: Run tests + build**

Run: `cd package && npx vitest run && npm run build`
Expected: tests PASS; `dist/` produced with `index.js`, `index.cjs`, `index.d.ts`, `hooks/index.js`.

- [ ] **Step 6: Commit**

```bash
git add package/src/OmniClient.ts package/src/index.ts package/src/hooks package/src/OmniClient.test.ts
git commit -q -m "feat: cloud-only OmniClient + exports + React hook"
```

---

## Task 6: Automated E2E against the emulator

**Files:**
- Create: `e2e/cloud_test.mjs`

This mirrors `aslan-omni-react-native`'s `cloud_test.mjs` but imports the built web SDK and reads the pairing code from a file written by the harness (the emulator prints it to stdout).

- [ ] **Step 1: Write `e2e/cloud_test.mjs`**

```js
// Web SDK cloud E2E: built @belkouche/omni-web ↔ real staging ↔ emulator (device).
const SDK = process.argv[2];              // path to package (built)
const CLOUD_BASE = process.argv[3];       // https://staging-api.aslanpay.ma/omni
const PAIR_CODE_FILE = process.env.PAIR_CODE_FILE;
const { OmniClient, MemoryTokenStore, isApproved, isReversed } = await import(`${SDK}/dist/index.js`);
const fs = await import('fs');

let pass = 0, fail = 0;
const ok = (n, c, extra = '') => { c ? (pass++, console.log(`  ✅ ${n} ${extra}`)) : (fail++, console.log(`  ❌ ${n} ${extra}`)); };

const omni = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: CLOUD_BASE });
console.log(`WEB CLOUD E2E — @belkouche/omni-web ↔ ${CLOUD_BASE} ↔ emulator\n`);

let code = null;
for (let i = 0; i < 100; i++) {
  try { const c = fs.readFileSync(PAIR_CODE_FILE, 'utf8').trim(); if (/^[0-9A-F]{8}$/.test(c)) { code = c; break; } } catch {}
  await new Promise((r) => setTimeout(r, 200));
}
ok('emulator produced a pairing code', !!code, code ? `(${code})` : '');
if (!code) { console.log('  no pairing code — emulator SSE may not be connected'); process.exit(1); }

const target = await omni.pairCloud({ pairingCode: code });
ok('pairCloud() → cloud target', target.mode === 'cloud', `deviceId=${target.deviceId?.slice(0, 10)}… merchant=${target.merchantName}`);

const approved = await omni.pay(target, { ref: `WEB-E2E-${Date.now()}`, amountCents: 1000 });
ok('pay 10.00 MAD → APPROVED', isApproved(approved), `auth=${approved.authNumber} stan=${approved.stan} card=${approved.cardNumber}`);

const declined = await omni.pay(target, { ref: `WEB-D-${Date.now()}`, amountCents: 1005 });
ok('pay ..05 → declined', declined.status === 'declined', `rc=${declined.responseCode}`);

const rev = await omni.reverse(target, { ref: `WEB-V-${Date.now()}`, originalRef: approved.ref, stan: approved.stan });
ok('reverse() → reversed', isReversed(rev));

const devices = await omni.listPos(target);
ok('listPos() → devices', devices.length >= 1 && devices[0].kind === 'cloud', `connected=${devices[0]?.connected}`);

console.log(`\n  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
```

- [ ] **Step 2: Run the E2E against the live emulator**

```bash
# ensure package is built first: cd package && npm run build
EMU=/Users/belkouche/Projects/aslan/aslan-omni-emulator/omni_emulator.py
BASE=https://staging-api.aslanpay.ma/omni
SDK=/Users/belkouche/Projects/aslan/aslan-omni-web/package
cd /Users/belkouche/Projects/aslan/aslan-omni-web/e2e
rm -f emu.log paircode.txt
python3 -u "$EMU" --no-lan --relay "$BASE" --token-file ./demo_cache.json > emu.log 2>&1 &
EMUPID=$!
( while true; do C=$(grep -oE "pairing code: [0-9A-F]{8}" emu.log 2>/dev/null | tail -1 | grep -oE "[0-9A-F]{8}"); [ -n "$C" ] && { echo -n "$C" > paircode.txt; break; }; sleep 0.2; done ) &
sleep 6
PAIR_CODE_FILE="$(pwd)/paircode.txt" node cloud_test.mjs "$SDK" "$BASE"
RC=$?
kill $EMUPID 2>/dev/null
exit $RC
```

Expected: `6 passed, 0 failed` (pairing code, pairCloud, approved, declined, reversed, listPos). This is the acceptance gate — the SDK works against the emulator.

- [ ] **Step 3: Commit**

```bash
git add e2e/cloud_test.mjs
git commit -q -m "test: web SDK cloud E2E against emulator (6/6)"
```

---

## Task 7: Next.js example app

**Files:**
- Create: `example-next/package.json`, `example-next/next.config.mjs`, `example-next/tsconfig.json`, `example-next/app/api/pair/route.ts`, `example-next/app/api/pay/route.ts`, `example-next/app/page.tsx`, `example-next/app/layout.tsx`

The app keeps the merchant apiKey server-side: the browser posts a pairing code / amount to Next.js route handlers, which use the SDK. To keep the pairing→pay credential across the two server routes without a DB, the example uses a single module-level `OmniClient` with a `MemoryTokenStore` (fine for a demo; documented as such).

- [ ] **Step 1: Write `example-next/package.json`**

```json
{
  "name": "omni-web-example",
  "private": true,
  "type": "module",
  "scripts": { "dev": "next dev -p 3200", "build": "next build", "start": "next start -p 3200" },
  "dependencies": {
    "@belkouche/omni-web": "file:../package",
    "next": "^15.0.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0"
  },
  "devDependencies": {
    "@types/node": "^22.0.0",
    "@types/react": "^18.3.0",
    "typescript": "^5.6.0"
  }
}
```

- [ ] **Step 2: Write `example-next/next.config.mjs`**

```js
/** @type {import('next').NextConfig} */
export default { reactStrictMode: true };
```

- [ ] **Step 3: Write `example-next/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022", "lib": ["dom", "dom.iterable", "esnext"],
    "module": "esnext", "moduleResolution": "bundler",
    "jsx": "preserve", "strict": true, "esModuleInterop": true,
    "skipLibCheck": true, "noEmit": true, "incremental": true,
    "plugins": [{ "name": "next" }]
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 4: Write `example-next/app/lib/omni.ts`** — shared server-side client:

```ts
import { OmniClient, MemoryTokenStore } from '@belkouche/omni-web';

const CLOUD_BASE = process.env.OMNI_CLOUD_BASE ?? 'https://staging-api.aslanpay.ma/omni';

// Module-level singleton so the paired credential (in MemoryTokenStore) survives
// between the /api/pair and /api/pay requests. Demo-only — a real app persists
// the credential per merchant session via a custom TokenStore.
let client: OmniClient | null = null;
let target: import('@belkouche/omni-web').OmniTarget | null = null;

export function getClient(): OmniClient {
  if (!client) client = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: CLOUD_BASE });
  return client;
}
export function setTarget(t: import('@belkouche/omni-web').OmniTarget) { target = t; }
export function getTarget() { return target; }
```

- [ ] **Step 5: Write `example-next/app/api/pair/route.ts`**

```ts
import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, setTarget } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const { pairingCode } = await req.json();
    if (!pairingCode) return NextResponse.json({ error: 'pairingCode required' }, { status: 400 });
    const target = await getClient().pairCloud({ pairingCode });
    setTarget(target);
    return NextResponse.json({ deviceId: target.deviceId, merchantName: target.merchantName });
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
```

- [ ] **Step 6: Write `example-next/app/api/pay/route.ts`**

```ts
import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, getTarget } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const target = getTarget();
    if (!target) return NextResponse.json({ error: 'Not paired — pair first' }, { status: 409 });
    const { amountCents, ref } = await req.json();
    const result = await getClient().pay(target, { ref: ref ?? `WEB-${Date.now()}`, amountCents: Number(amountCents) });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
```

- [ ] **Step 7: Write `example-next/app/layout.tsx`**

```tsx
export const metadata = { title: 'Aslan Omni — Web SDK Demo' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body style={{ fontFamily: 'system-ui', maxWidth: 480, margin: '40px auto', padding: 16 }}>{children}</body></html>;
}
```

- [ ] **Step 8: Write `example-next/app/page.tsx`** — client UI:

```tsx
'use client';
import { useState } from 'react';

export default function Home() {
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('10.00');
  const [merchant, setMerchant] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pair = async () => {
    setBusy(true); setResult(null);
    const r = await fetch('/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pairingCode: code.trim() }) });
    const j = await r.json();
    setMerchant(r.ok ? (j.merchantName ?? j.deviceId) : null);
    if (!r.ok) setResult(`Pair failed: ${j.error}`);
    setBusy(false);
  };
  const pay = async () => {
    setBusy(true); setResult(null);
    const r = await fetch('/api/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCents: Math.round(parseFloat(amount) * 100) }) });
    const j = await r.json();
    setResult(r.ok ? `${j.status.toUpperCase()} — auth=${j.authNumber ?? '-'} stan=${j.stan ?? '-'} card=${j.cardNumber ?? '-'}` : `Error: ${j.error}`);
    setBusy(false);
  };

  return (
    <main>
      <h1>Aslan Omni — Web SDK Demo</h1>
      <p>Start the emulator (<code>--no-lan --relay</code>), copy its pairing code here.</p>
      <fieldset><legend>1. Pair</legend>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C3D4" style={{ width: '100%' }} />
        <button disabled={busy || code.length < 8} onClick={pair}>Pair</button>
        {merchant && <p>✅ Paired with <b>{merchant}</b></p>}
      </fieldset>
      <fieldset disabled={!merchant}><legend>2. Pay</legend>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: '100%' }} />
        <button disabled={busy} onClick={pay}>Pay</button>
        <p style={{ color: '#555', fontSize: 12 }}>Magic amounts: …00 approved · …05 declined</p>
      </fieldset>
      {result && <pre style={{ background: '#f4f4f4', padding: 12, whiteSpace: 'pre-wrap' }}>{result}</pre>}
    </main>
  );
}
```

- [ ] **Step 9: Build the example (proves the SDK integrates in Next.js)**

Run: `cd package && npm run build && cd ../example-next && npm install && npm run build`
Expected: Next build succeeds, no type errors, `@belkouche/omni-web` resolves.

- [ ] **Step 10: Commit**

```bash
git add example-next
git commit -q -m "feat: Next.js example app (server-routed pair/pay)"
```

---

## Task 8: README + finalize

**Files:**
- Create: `aslan-omni-web/README.md`, `aslan-omni-web/.gitignore`

- [ ] **Step 1: Write `.gitignore`** (`node_modules`, `dist`, `.next`, `e2e/*.log`, `e2e/paircode.txt`, `e2e/demo_cache.json`).

- [ ] **Step 2: Write `README.md`** — install, quickstart (server + client), the emulator E2E command, and a note that this is cloud-transport only (LAN needs the RN SDK). Match the didactic tone of the emulator README's cloud section.

- [ ] **Step 3: Final verification — full green**

Run:
```bash
cd package && npm run typecheck && npx vitest run && npm run build
```
Expected: typecheck clean, all unit tests pass, build emits dist. Then re-run the Task 6 E2E: `6 passed, 0 failed`.

- [ ] **Step 4: Commit**

```bash
git add README.md .gitignore
git commit -q -m "docs: README + gitignore"
```

---

## Self-review checklist (run before starting)

- **Spec coverage:** package (Tasks 1–5), emulator E2E (Task 6), Next.js example (Task 7), docs (Task 8) — all covered.
- **Type consistency:** `OmniTarget` is cloud-only everywhere; `CloudTransport`/`Transport`/`OmniClient` signatures match the RN originals minus LAN.
- **No placeholders:** every code step has full code.
- **Acceptance gate:** Task 6 + Task 8 Step 3 require a live `6 passed, 0 failed` against the emulator.
