import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { OmniClient, MemoryTokenStore, type OmniTarget } from '@belkouche/omni-web';

const CLOUD_BASE = process.env.OMNI_CLOUD_BASE ?? 'https://staging-api.aslanpay.ma/omni';

// Pin the client (and its MemoryTokenStore) on globalThis. In Next.js dev each
// route handler is compiled into its own module graph, so a plain module-level
// singleton in this file is NOT shared between /api/pair and /api/pay — the
// paired credential written by one route would be invisible to the other.
// globalThis is the one object shared across all those module instances.
const g = globalThis as typeof globalThis & { __omniClient?: OmniClient };

export function getClient(): OmniClient {
  if (!g.__omniClient) {
    g.__omniClient = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: CLOUD_BASE });
  }
  return g.__omniClient;
}

// Server-only secret for signing pairing handles. Ephemeral per process (fine
// for a demo); set OMNI_HANDLE_SECRET to persist across restarts.
const gh = globalThis as typeof globalThis & { __omniHandleSecret?: string };
function handleSecret(): string {
  if (!gh.__omniHandleSecret) {
    gh.__omniHandleSecret = process.env.OMNI_HANDLE_SECRET ?? randomBytes(32).toString('hex');
  }
  return gh.__omniHandleSecret;
}

// Opaque, tamper-proof handle binding a deviceId. The browser holds only this
// handle, never the raw deviceId — so it can't route a payment to a terminal it
// didn't pair (no IDOR by guessing/reusing a deviceId).
export function signHandle(deviceId: string): string {
  const sig = createHmac('sha256', handleSecret()).update(deviceId).digest('hex');
  return `${Buffer.from(deviceId).toString('base64url')}.${sig}`;
}

function verifyHandle(handle: string): string | null {
  const dot = handle.lastIndexOf('.');
  if (dot < 0) return null;
  const deviceId = Buffer.from(handle.slice(0, dot), 'base64url').toString();
  const sig = handle.slice(dot + 1);
  const expected = createHmac('sha256', handleSecret()).update(deviceId).digest('hex');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return deviceId;
}

// Resolve the paired target from a signed handle only. A raw client-supplied
// deviceId is never trusted for routing a payment.
export async function resolveTargetFromHandle(handle: string): Promise<OmniTarget | null> {
  const deviceId = verifyHandle(handle);
  if (!deviceId) return null;
  const targets = await getClient().getTargets();
  return targets.find((t) => t.deviceId === deviceId) ?? null;
}
