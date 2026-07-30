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
