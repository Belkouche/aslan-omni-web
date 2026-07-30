import type { PayRequest, PayResult, ReversalRequest, PosInfo, PayStatus } from '../types';
import type { Transport } from './Transport';
import { httpJson } from '../http';

export interface CloudTransportConfig {
  baseUrl: string;
  apiKey: string;
  deviceId: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

interface CloudPayResponse {
  commandId?: string; status: PayStatus; responseCode?: string; responseMessage?: string;
  authNumber?: string; stan?: string; rrn?: string; cardNumber?: string; cardScheme?: string;
  txDate?: string; txTime?: string;
}

export class CloudTransport implements Transport {
  constructor(private readonly cfg: CloudTransportConfig) {}

  private get fetchImpl() { return this.cfg.fetchImpl ?? fetch; }
  private auth() { return { Authorization: `Bearer ${this.cfg.apiKey}`, 'Content-Type': 'application/json' }; }

  async pay(req: PayRequest): Promise<PayResult> {
    const res = await httpJson<CloudPayResponse>({
      fetchImpl: this.fetchImpl,
      url: `${this.cfg.baseUrl}/cloud/pay`,
      method: 'POST',
      headers: this.auth(),
      body: JSON.stringify(req),
      timeoutMs: this.cfg.timeoutMs,
      allowStatuses: [408],
    });
    return toPayResult(req.ref, res);
  }

  async reverse(req: ReversalRequest): Promise<PayResult> {
    const res = await httpJson<CloudPayResponse>({
      fetchImpl: this.fetchImpl,
      url: `${this.cfg.baseUrl}/cloud/reverse`,
      method: 'POST',
      headers: this.auth(),
      body: JSON.stringify(req),
      timeoutMs: this.cfg.timeoutMs,
      allowStatuses: [408],
    });
    return toPayResult(req.ref, res);
  }

  async listPos(): Promise<PosInfo[]> {
    const res = await httpJson<{ devices: Array<{ deviceId: string; merchantName?: string; connected: boolean; active: boolean }> }>({
      fetchImpl: this.fetchImpl,
      url: `${this.cfg.baseUrl}/cloud/devices`,
      method: 'GET',
      headers: this.auth(),
      timeoutMs: this.cfg.timeoutMs,
    });
    return res.devices.map((d) => ({
      kind: 'cloud', deviceId: d.deviceId, merchantName: d.merchantName,
      connected: d.connected, active: d.active,
    }));
  }

  async revokePos(id: string): Promise<void> {
    await httpJson({
      fetchImpl: this.fetchImpl,
      url: `${this.cfg.baseUrl}/cloud/devices/${encodeURIComponent(id)}/revoke`,
      method: 'POST',
      headers: this.auth(),
      timeoutMs: this.cfg.timeoutMs,
    });
  }
}

function toPayResult(ref: string, r: CloudPayResponse): PayResult {
  return {
    status: r.status,
    ref,
    responseCode: r.responseCode,
    responseMessage: r.responseMessage,
    authNumber: r.authNumber,
    stan: r.stan,
    rrn: r.rrn,
    cardNumber: r.cardNumber,
    cardScheme: r.cardScheme,
    transactionDate: r.txDate,
    transactionTime: r.txTime,
  };
}
