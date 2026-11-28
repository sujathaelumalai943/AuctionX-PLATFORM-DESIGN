const tokenKey = 'ax-token';
const apiRoot = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json');
  const token = localStorage.getItem(tokenKey);
  if (token) headers.set('authorization', `Bearer ${token}`);
  const response = await fetch(`${apiRoot}${path}`, { ...init, headers });
  const raw = await response.text();
  let result: { error?: string };
  try { result = raw ? JSON.parse(raw) : {}; }
  catch { throw new Error('AuctionX could not read the API response. Make sure the API server is running on port 3001.'); }
  if (!response.ok) throw new Error(result.error || 'The request failed.');
  return result as T;
}
export { tokenKey };
