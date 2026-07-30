import { describe, it, expect } from 'vitest';
import { isApproved, isDeclined, isReversed, type PayResult } from './types';

const mk = (status: PayResult['status']): PayResult => ({ status, ref: 'r' });

describe('status guards', () => {
  it('classifies status', () => {
    expect(isApproved(mk('approved'))).toBe(true);
    expect(isDeclined(mk('declined'))).toBe(true);
    expect(isReversed(mk('reversed'))).toBe(true);
    expect(isApproved(mk('declined'))).toBe(false);
  });
});
