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
