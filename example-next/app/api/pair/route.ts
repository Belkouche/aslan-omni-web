import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const { pairingCode } = await req.json();
    if (!pairingCode) return NextResponse.json({ error: 'pairingCode required' }, { status: 400 });
    // pairCloud stores the credential (keyed by deviceId) in the shared client's
    // token store; the browser echoes deviceId back on /api/pay to resolve it.
    const target = await getClient().pairCloud({ pairingCode });
    return NextResponse.json({ deviceId: target.deviceId, merchantName: target.merchantName });
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
