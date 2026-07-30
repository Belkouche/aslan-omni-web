export type OmniErrorCode =
  | 'Unauthorized'
  | 'Conflict'
  | 'PaymentTimeout'
  | 'TerminalNotConnected'
  | 'PairingFailed'
  | 'NetworkError'
  | 'NotFound'
  | 'ProtocolError';

export class OmniError extends Error {
  constructor(
    public readonly code: OmniErrorCode,
    message: string,
    public readonly httpStatus?: number,
  ) {
    super(message);
    this.name = 'OmniError';
  }
}

export function errorFromHttpStatus(status: number, body: string): OmniError {
  switch (status) {
    case 401: return new OmniError('Unauthorized', body || 'Unauthorized', 401);
    case 404: return new OmniError('NotFound', body || 'Not found', 404);
    case 409: return new OmniError('Conflict', body || 'Conflict', 409);
    case 503: return new OmniError('TerminalNotConnected', body || 'Terminal not connected', 503);
    default:  return new OmniError('ProtocolError', body || `Unexpected status ${status}`, status);
  }
}
