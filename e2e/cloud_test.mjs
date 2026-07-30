// Web SDK cloud E2E: built @belkouche/omni-web ↔ real staging ↔ emulator (device).
const SDK = process.argv[2];              // path to package (built)
const CLOUD_BASE = process.argv[3];       // https://staging-api.aslanpay.ma/omni
const PAIR_CODE_FILE = process.env.PAIR_CODE_FILE;
const { OmniClient, MemoryTokenStore, isApproved, isReversed } = await import(`${SDK}/dist/index.js`);
const fs = await import('fs');

let pass = 0, fail = 0;
const ok = (n, c, extra = '') => { c ? (pass++, console.log(`  ✅ ${n} ${extra}`)) : (fail++, console.log(`  ❌ ${n} ${extra}`)); };

const omni = new OmniClient({ tokenStore: new MemoryTokenStore(), cloudBaseUrl: CLOUD_BASE });
console.log(`WEB CLOUD E2E — @belkouche/omni-web ↔ ${CLOUD_BASE} ↔ emulator\n`);

let code = null;
for (let i = 0; i < 100; i++) {
  try { const c = fs.readFileSync(PAIR_CODE_FILE, 'utf8').trim(); if (/^[0-9A-F]{8}$/.test(c)) { code = c; break; } } catch {}
  await new Promise((r) => setTimeout(r, 200));
}
ok('emulator produced a pairing code', !!code, code ? `(${code})` : '');
if (!code) { console.log('  no pairing code — emulator SSE may not be connected'); process.exit(1); }

const target = await omni.pairCloud({ pairingCode: code });
ok('pairCloud() → cloud target', target.mode === 'cloud', `deviceId=${target.deviceId?.slice(0, 10)}… merchant=${target.merchantName}`);

const approved = await omni.pay(target, { ref: `WEB-E2E-${Date.now()}`, amountCents: 1000 });
ok('pay 10.00 MAD → APPROVED', isApproved(approved), `auth=${approved.authNumber} stan=${approved.stan} card=${approved.cardNumber}`);

const declined = await omni.pay(target, { ref: `WEB-D-${Date.now()}`, amountCents: 1005 });
ok('pay ..05 → declined', declined.status === 'declined', `rc=${declined.responseCode}`);

const rev = await omni.reverse(target, { ref: `WEB-V-${Date.now()}`, originalRef: approved.ref, stan: approved.stan });
ok('reverse() → reversed', isReversed(rev));

const devices = await omni.listPos(target);
ok('listPos() → devices', devices.length >= 1 && devices[0].kind === 'cloud', `connected=${devices[0]?.connected}`);

console.log(`\n  ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
