import { describe, it, expect } from 'vitest';
import { OmniError, errorFromHttpStatus } from './errors';

describe('errorFromHttpStatus', () => {
  it('maps known statuses', () => {
    expect(errorFromHttpStatus(401, '').code).toBe('Unauthorized');
    expect(errorFromHttpStatus(404, '').code).toBe('NotFound');
    expect(errorFromHttpStatus(409, '').code).toBe('Conflict');
    expect(errorFromHttpStatus(503, '').code).toBe('TerminalNotConnected');
    expect(errorFromHttpStatus(500, '').code).toBe('ProtocolError');
  });
  it('is an OmniError', () => {
    expect(errorFromHttpStatus(401, 'x')).toBeInstanceOf(OmniError);
  });
});
