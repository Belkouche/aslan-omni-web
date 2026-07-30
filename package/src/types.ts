export type OmniTarget = { mode: 'cloud'; deviceId: string; merchantName?: string };

export interface PairResult { target: OmniTarget; }

export interface PayRequest {
  ref: string;            // idempotency key, max 40 chars
  amountCents: number;
  cashierId?: string;
  tillId?: string;
  description?: string;
}

export interface ReversalRequest { ref: string; originalRef: string; stan: string; }

export type PayStatus = 'approved' | 'declined' | 'cancelled' | 'timeout' | 'reversed';

export interface PayResult {
  status: PayStatus;
  ref: string;
  responseCode?: string;
  responseMessage?: string;
  authNumber?: string;
  stan?: string;
  rrn?: string;
  cardNumber?: string;
  cardScheme?: string;
  terminalId?: string;
  merchantId?: string;
  transactionDate?: string;
  transactionTime?: string;
  amountCents?: number;
}

export type PosInfo = { kind: 'cloud'; deviceId: string; merchantName?: string; connected: boolean; active: boolean };

export const isApproved = (r: PayResult): boolean => r.status === 'approved';
export const isDeclined = (r: PayResult): boolean => r.status === 'declined';
export const isCancelled = (r: PayResult): boolean => r.status === 'cancelled';
export const isTimeout = (r: PayResult): boolean => r.status === 'timeout';
export const isReversed = (r: PayResult): boolean => r.status === 'reversed';
