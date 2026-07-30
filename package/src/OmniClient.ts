import type { OmniTarget, PayRequest, PayResult, ReversalRequest, PosInfo } from './types';
import { OmniError } from './errors';
import { type TokenStore, MemoryTokenStore } from './tokenStore';
import { CloudTransport } from './transport/CloudTransport';
import type { Transport } from './transport/Transport';
import { pairCloud } from './pairing';

export interface OmniClientOptions {
  tokenStore?: TokenStore;
  cloudBaseUrl?: string;
  payTimeoutMs?: number;
  defaultTimeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class OmniClient {
  private readonly store: TokenStore;
  private readonly cloudBaseUrl: string;
  private readonly payTimeoutMs: number;
  private readonly defaultTimeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(opts: OmniClientOptions = {}) {
    this.store = opts.tokenStore ?? new MemoryTokenStore();
    this.cloudBaseUrl = opts.cloudBaseUrl ?? 'https://api.aslanpay.ma/omni';
    this.payTimeoutMs = opts.payTimeoutMs ?? 95000;
    this.defaultTimeoutMs = opts.defaultTimeoutMs ?? 10000;
    this.fetchImpl = opts.fetchImpl ?? fetch;
  }

  async getTargets(): Promise<OmniTarget[]> {
    return (await this.store.list()).map((c) => c.target);
  }

  pairCloud(opts: { pairingCode: string }): Promise<OmniTarget> {
    return pairCloud(
      { store: this.store, fetchImpl: this.fetchImpl, timeoutMs: this.defaultTimeoutMs, cloudBaseUrl: this.cloudBaseUrl },
      opts,
    );
  }

  private async transportFor(target: OmniTarget, timeoutMs: number): Promise<Transport> {
    const cred = await this.store.get(target.deviceId);
    if (!cred) throw new OmniError('NotFound', `No stored credential for ${target.deviceId}`);
    if (!cred.apiKey) throw new OmniError('Unauthorized', 'Cloud credential missing apiKey — re-pair');
    return new CloudTransport({
      baseUrl: this.cloudBaseUrl, apiKey: cred.apiKey, deviceId: target.deviceId,
      timeoutMs, fetchImpl: this.fetchImpl,
    });
  }

  pay(target: OmniTarget, req: PayRequest): Promise<PayResult> {
    return this.transportFor(target, this.payTimeoutMs).then((t) => t.pay(req));
  }
  reverse(target: OmniTarget, req: ReversalRequest): Promise<PayResult> {
    return this.transportFor(target, this.payTimeoutMs).then((t) => t.reverse(req));
  }
  listPos(target: OmniTarget): Promise<PosInfo[]> {
    return this.transportFor(target, this.defaultTimeoutMs).then((t) => t.listPos());
  }
  revokePos(target: OmniTarget, id: string): Promise<void> {
    return this.transportFor(target, this.defaultTimeoutMs).then((t) => t.revokePos(id));
  }
}
