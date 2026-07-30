import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, signHandle } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const { pairingCode } = await req.json();
    if (!pairingCode) return NextResponse.json({ error: 'pairingCode required' }, { status: 400 });
    // pairCloud stores the credential (keyed by deviceId) in the shared client's
    // token store. The browser gets back an opaque signed handle (not the raw
    // deviceId), which it presents on /api/pay — so it can only pay the terminal
    // it actually paired.
    const target = await getClient().pairCloud({ pairingCode });
    return NextResponse.json({ handle: signHandle(target.deviceId), merchantName: target.merchantName });
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
