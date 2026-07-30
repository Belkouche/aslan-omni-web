'use client';
import { useState } from 'react';

export default function Home() {
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('10.00');
  const [merchant, setMerchant] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pair = async () => {
    setBusy(true); setResult(null);
    const r = await fetch('/api/pair', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pairingCode: code.trim() }) });
    const j = await r.json();
    setMerchant(r.ok ? (j.merchantName ?? j.deviceId) : null);
    setDeviceId(r.ok ? j.deviceId : null);
    if (!r.ok) setResult(`Pair failed: ${j.error}`);
    setBusy(false);
  };
  const pay = async () => {
    setBusy(true); setResult(null);
    const r = await fetch('/api/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ amountCents: Math.round(parseFloat(amount) * 100), deviceId }) });
    const j = await r.json();
    setResult(r.ok ? `${j.status.toUpperCase()} — auth=${j.authNumber ?? '-'} stan=${j.stan ?? '-'} card=${j.cardNumber ?? '-'}` : `Error: ${j.error}`);
    setBusy(false);
  };

  return (
    <main>
      <h1>Aslan Omni — Web SDK Demo</h1>
      <p>Start the emulator (<code>--no-lan --relay</code>), copy its pairing code here.</p>
      <fieldset><legend>1. Pair</legend>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="A1B2C3D4" style={{ width: '100%' }} />
        <button disabled={busy || code.length < 8} onClick={pair}>Pair</button>
        {merchant && <p>✅ Paired with <b>{merchant}</b></p>}
      </fieldset>
      <fieldset disabled={!merchant}><legend>2. Pay</legend>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: '100%' }} />
        <button disabled={busy} onClick={pay}>Pay</button>
        <p style={{ color: '#555', fontSize: 12 }}>Magic amounts: …00 approved · …05 declined</p>
      </fieldset>
      {result && <pre style={{ background: '#f4f4f4', padding: 12, whiteSpace: 'pre-wrap' }}>{result}</pre>}
    </main>
  );
}
