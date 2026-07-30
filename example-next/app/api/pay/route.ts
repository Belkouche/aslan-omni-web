import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, resolveTarget } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const { amountCents, ref, deviceId } = await req.json();
    if (!deviceId) return NextResponse.json({ error: 'deviceId required — pair first' }, { status: 409 });
    const target = await resolveTarget(deviceId);
    if (!target) return NextResponse.json({ error: 'Not paired — pair first' }, { status: 409 });
    const result = await getClient().pay(target, { ref: ref ?? `WEB-${Date.now()}`, amountCents: Number(amountCents) });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
