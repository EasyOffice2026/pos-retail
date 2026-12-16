const TOKEN_KEY = 'pos_retail_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function formatKwd(fils: number): string {
  const neg = fils < 0;
  const abs = Math.abs(fils);
  const val = (abs / 1000).toFixed(3);
  return `${neg ? '-' : ''}${val} KWD`;
}

export function kwdToFils(val: string | number): number {
  const n = typeof val === 'number' ? val : parseFloat(val);
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 1000);
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) msg = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
