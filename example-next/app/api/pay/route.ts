import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, resolveTargetFromHandle } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    // Routing is driven by an opaque HMAC-signed handle issued at /api/pair — a
    // raw client-supplied deviceId is never trusted, so a caller can only pay the
    // terminal it paired (no IDOR by guessing another deviceId). A production app
    // should additionally bind the handle to an authenticated merchant session.
    const { amountCents, ref, handle } = await req.json();
    if (!handle) return NextResponse.json({ error: 'handle required — pair first' }, { status: 409 });
    const target = await resolveTargetFromHandle(handle);
    if (!target) return NextResponse.json({ error: 'Not paired — pair first' }, { status: 409 });
    const result = await getClient().pay(target, { ref: ref ?? `WEB-${Date.now()}`, amountCents: Number(amountCents) });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
