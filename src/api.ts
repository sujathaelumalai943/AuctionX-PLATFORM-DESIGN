const apiRoot = import.meta.env.VITE_API_URL || '/api';
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  const response = await fetch(`${apiRoot}${path}`, { ...init, headers });
  const raw = await response.text();
  let result: { error?: string };
  try { result = raw ? JSON.parse(raw) : {}; }
  catch { throw new Error('The auction service is unavailable. Your AuctionX account is not affected.'); }
  if (!response.ok) throw new Error(result.error || 'The request failed.');
  return result as T;
}
