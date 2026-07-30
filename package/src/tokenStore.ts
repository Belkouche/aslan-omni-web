import type { OmniTarget } from './types';

export interface StoredCredential {
  target: OmniTarget;
  apiKey?: string;
  merchantId?: string;
  merchantName?: string;
  pairedAt: string;
}

export interface TokenStore {
  get(key: string): Promise<StoredCredential | null>; // key = deviceId
  set(key: string, cred: StoredCredential): Promise<void>;
  remove(key: string): Promise<void>;
  list(): Promise<StoredCredential[]>;
}

/** In-memory store — default. For persistence, implement TokenStore over your own storage. */
export class MemoryTokenStore implements TokenStore {
  private readonly map = new Map<string, StoredCredential>();
  async get(key: string) { return this.map.get(key) ?? null; }
  async set(key: string, cred: StoredCredential) { this.map.set(key, cred); }
  async remove(key: string) { this.map.delete(key); }
  async list() { return Array.from(this.map.values()); }
}
