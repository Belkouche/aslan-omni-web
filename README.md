# @belkouche/omni-web

Web / Next.js SDK to take **card payments** on an **Aslan Omni** terminal from JavaScript —
Node, the browser, and Next.js (server routes, server actions, or client components).

This is the **cloud-transport** port of [`@belkouche/omni-react-native`](../aslan-omni-react-native):
the exact same `pairCloud → pay → reverse → listPos` surface, over HTTPS to the Aslan Omni
cloud. It is pure `fetch`/JSON with **no native dependencies**.

> **Cloud only.** The LAN transport (UDP discovery + on-device HMAC) is intentionally not
> ported — browsers can't do UDP, and the cloud path covers the web use case. For LAN, use the
> React Native SDK.

---

## Install

```bash
npm install @belkouche/omni-web
```

Requires Node ≥18 (for global `fetch`). React is an **optional** peer dependency — only needed
if you import the `/react` hook.

---

## The mental model

Your code is the **caller**. It talks only to the Aslan Omni **cloud**, never to the terminal
directly. The cloud brokers each payment to whichever terminal is paired and returns the result:

```
  your code ── pairCloud / pay / reverse ──▶  api.aslanpay.ma/omni  ──▶  terminal
  your code ◀──────── PayResult ───────────  (the cloud broker)     ◀──  (executes card txn)
```

So `pay()` resolves once the terminal has run the card and the cloud has the result.

---

## Quickstart

### 1. Pair to a terminal

The terminal (or the emulator) displays an 8-character **pairing code**. Exchange it for a
merchant `apiKey`, held inside the client:

```ts
import { OmniClient, MemoryTokenStore, isApproved } from '@belkouche/omni-web';

const omni = new OmniClient({
  tokenStore: new MemoryTokenStore(),
  cloudBaseUrl: 'https://staging-api.aslanpay.ma/omni', // omit for production default
});

const target = await omni.pairCloud({ pairingCode: 'A1B2C3D4' });
// target = { mode: 'cloud', deviceId: '…', merchantName: '…' }
```

### 2. Take a payment

```ts
const result = await omni.pay(target, { ref: 'ORDER-1001', amountCents: 1000 });

if (isApproved(result)) {
  console.log(`Approved — auth ${result.authNumber}, card ${result.cardNumber}`);
} else {
  console.log(`${result.status} — RC ${result.responseCode}`);
}
```

`ref` is your idempotency key. `amountCents` is an integer (`1000` = 10.00 MAD).

### 3. Reverse / list terminals

```ts
await omni.reverse(target, { ref: 'VOID-1', originalRef: 'ORDER-1001', stan: result.stan });
const devices = await omni.listPos(target); // [{ kind: 'cloud', connected, active, … }]
```

---

## Timeouts & reconciliation (read this)

**A `timeout` is not a failure.** If `pay()` returns `status: 'timeout'` (the terminal
didn't respond within 95 s), the card **may still have been charged** — the result can be
lost on the way back. So the golden rule:

> **Never credit the order (and never void) on a raw timeout. Reconcile first.**

### The one rule that keeps you safe: reuse the same `ref`

`ref` is a strict idempotency key — there is only ever **one** command per `ref`, server-side.
So **on timeout, just call `pay()` again with the *same* `ref`.** This never creates a second
charge:

```ts
async function payWithReconcile(target, req) {
  let r = await omni.pay(target, req);
  while (r.status === 'timeout') {
    // SAME req.ref — never generate a new one. The server won't double-charge;
    // it returns the real outcome once the terminal has one.
    r = await omni.pay(target, req);
  }
  return r; // 'approved' | 'declined' | 'cancelled'
}
```

What a re-`pay()` with the same `ref` returns:

| State of that `ref` server-side | What you get back |
|---|---|
| **Completed** (terminal answered) | The **original result** (same `authNumber`, `stan`…). No new terminal prompt. |
| **In progress** | `409` (`OmniError` code `Conflict`) — a call is still running. |
| **Timed out** | The server **re-sends** the command to the terminal — never a duplicate. |

> ⚠️ **The only real trap is generating a *new* `ref` to retry.** A new `ref` = a new
> command = the one way to double-charge. Keep the same `ref` and you're safe by construction.

### Check status without re-triggering the terminal

If you'd rather just *look* at the outcome (not re-prompt the terminal), poll the command
status. The `commandId` is on the `pay()` response even on timeout:

```
GET {cloudBaseUrl}/cloud/pay/{commandId}/status
→ { status, resultStatus, authNumber, stan, … }
```

### Recommended flow

```
pay(ref = ORDER-1001)
  ├─ approved / declined  → done, handle the result
  └─ timeout              → DON'T credit yet. Reconcile:
        • re-pay(ORDER-1001)  ← same ref → approved → credit · declined → nothing · timeout → retry later
        • or GET /cloud/pay/{commandId}/status
        • if a charge is confirmed but unwanted → reverse({ originalRef: 'ORDER-1001', stan })
```

**Net result:** no double charge (guaranteed by `ref` uniqueness), and no order credited by
mistake (you only credit after reconciling — never on a bare timeout).

---

## Use in Next.js

The merchant `apiKey` should stay on the server. Keep the SDK in **route handlers / server
actions**, and have the browser call your own `/api/*`:

```ts
// app/api/pay/route.ts  (server)
import { OmniClient, MemoryTokenStore } from '@belkouche/omni-web';

const omni = new OmniClient({ cloudBaseUrl: process.env.OMNI_CLOUD_BASE });
// (pair once, persist the target/apiKey per merchant session via a custom TokenStore)

export async function POST(req: Request) {
  const { amountCents, ref } = await req.json();
  const result = await omni.pay(target, { ref, amountCents });
  return Response.json(result);
}
```

The SDK also runs fine in a client component if you accept exposing the apiKey (e.g. an
internal tool). A full working app is in [`example-next/`](./example-next).

---

## React hook (optional)

```ts
import { useOmniPayment } from '@belkouche/omni-web/react';

const { pay, status, result, error } = useOmniPayment(omni, target);
// status: 'idle' | 'waiting' | 'approved' | 'declined' | 'cancelled' | 'timeout' | 'reversed'
```

---

## API

| Method | Description |
|---|---|
| `new OmniClient(opts)` | `tokenStore`, `cloudBaseUrl`, `payTimeoutMs` (95s), `defaultTimeoutMs` (10s), `fetchImpl` |
| `pairCloud({ pairingCode })` | Exchange a pairing code for a cloud `OmniTarget` (stores the apiKey) |
| `pay(target, { ref, amountCents })` | Run a payment; resolves to a `PayResult` |
| `reverse(target, { ref, originalRef, stan })` | Reverse a prior approval |
| `listPos(target)` | List the merchant's cloud terminals |
| `revokePos(target, deviceId)` | Revoke a terminal's pairing |
| `getTargets()` | Targets currently in the token store |

**Result helpers:** `isApproved`, `isDeclined`, `isCancelled`, `isTimeout`, `isReversed`.

**Persistence:** `MemoryTokenStore` is the default (lost on restart). Implement the `TokenStore`
interface over your own storage (DB, Redis, cookies) to persist merchant credentials.

---

## Testing against the emulator

The SDK is verified end-to-end against the
[Aslan Omni emulator](../aslan-omni-emulator) via real staging.

```bash
# 1. build the SDK
cd package && npm run build

# 2. start the emulator as a cloud device (zero setup — shared demo terminal)
python3 ../../aslan-omni-emulator/omni_emulator.py --no-lan --relay \
  https://staging-api.aslanpay.ma/omni

# 3. run the E2E (reads the emulator's pairing code, drives the full flow)
#    see e2e/cloud_test.mjs — asserts pairCloud, approved, declined, reverse, listPos
```

Deterministic outcomes by amount (emulator magic amounts): `…00` approved, `…05` declined.

---

## Requirements

- Node ≥18 (global `fetch`)
- React ≥18 — only for the `/react` hook (optional)
