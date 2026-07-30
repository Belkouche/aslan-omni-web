import { OmniError, errorFromHttpStatus } from './errors';

export interface HttpArgs {
  fetchImpl: typeof fetch;
  url: string;
  method: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs: number;
  /** HTTP statuses to return (parsed) instead of throwing — e.g. [408] for long-poll timeout. */
  allowStatuses?: number[];
}

/** Perform a fetch with timeout; parse JSON on 2xx (and allowStatuses); throw OmniError otherwise. */
export async function httpJson<T = unknown>(args: HttpArgs): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), args.timeoutMs);
  let res: Response;
  try {
    res = await args.fetchImpl(args.url, {
      method: args.method,
      headers: args.headers,
      body: args.body,
      signal: controller.signal,
    });
  } catch (e) {
    throw new OmniError('NetworkError', (e as Error).message || 'Network error');
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text().catch(() => '');
  const ok = res.ok || (args.allowStatuses?.includes(res.status) ?? false);
  if (!ok) throw errorFromHttpStatus(res.status, text);
  if (!text) return undefined as unknown as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new OmniError('ProtocolError', `Invalid JSON response: ${text.slice(0, 120)}`);
  }
}
