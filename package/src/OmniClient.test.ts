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
