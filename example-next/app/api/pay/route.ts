import { NextResponse } from 'next/server';
import { OmniError } from '@belkouche/omni-web';
import { getClient, getTarget } from '../../lib/omni';

export async function POST(req: Request) {
  try {
    const target = getTarget();
    if (!target) return NextResponse.json({ error: 'Not paired — pair first' }, { status: 409 });
    const { amountCents, ref } = await req.json();
    const result = await getClient().pay(target, { ref: ref ?? `WEB-${Date.now()}`, amountCents: Number(amountCents) });
    return NextResponse.json(result);
  } catch (e) {
    const status = e instanceof OmniError ? (e.httpStatus ?? 500) : 500;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
}
