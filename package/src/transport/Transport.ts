import type { PayRequest, PayResult, ReversalRequest, PosInfo } from '../types';

export interface Transport {
  pay(req: PayRequest): Promise<PayResult>;
  reverse(req: ReversalRequest): Promise<PayResult>;
  listPos(): Promise<PosInfo[]>;
  revokePos(id: string): Promise<void>;
}
