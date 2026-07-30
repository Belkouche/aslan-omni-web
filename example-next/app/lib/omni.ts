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

// The pairing is resolved per request from the client's token store by deviceId,
// which the browser echoes back after pairing — no cross-route in-memory `target`.
export async function resolveTarget(deviceId: string): Promise<OmniTarget | null> {
  const targets = await getClient().getTargets();
  return targets.find((t) => t.deviceId === deviceId) ?? null;
}
