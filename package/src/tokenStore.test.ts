import { describe, it, expect } from 'vitest';
import { MemoryTokenStore } from './tokenStore';

describe('MemoryTokenStore', () => {
  it('round-trips credentials', async () => {
    const s = new MemoryTokenStore();
    const cred = { target: { mode: 'cloud' as const, deviceId: 'd1' }, apiKey: 'k', pairedAt: 'now' };
    await s.set('d1', cred);
    expect(await s.get('d1')).toEqual(cred);
    expect(await s.list()).toHaveLength(1);
    await s.remove('d1');
    expect(await s.get('d1')).toBeNull();
  });
});
