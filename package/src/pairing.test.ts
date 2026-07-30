import { describe, it, expect } from 'vitest';
import { pairCloud } from './pairing';
import { MemoryTokenStore } from './tokenStore';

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
