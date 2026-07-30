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
