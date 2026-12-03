// Centraliza toda comunicação com a API VetCare
// URL base centralizada
export const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'https://vetcare-zcak.onrender.com';

export function getBaseUrl() {
  return API_BASE_URL;
}

function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = localStorage.getItem('token');
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Chama a API; em 401/403 limpa o token e devolve o usuário ao login. */
export async function apiRequest<T = any>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' = 'GET',
  body?: unknown,
  onUnauthorized?: () => void,
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: getAuthHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  if ((res.status === 401 || res.status === 403) && onUnauthorized) {
    localStorage.removeItem('token');
    onUnauthorized();
    throw new ApiError('Sessão expirada', res.status);
  }
  if (!res.ok) {
    let message = `Erro ${res.status}`;
    try {
      const err = await res.json();
      message = err.message || (Array.isArray(err.message) ? err.message.join(' | ') : message);
    } catch {
      /* resposta sem corpo JSON */
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const apiGet = <T = any>(path: string, onUnauthorized?: () => void) =>
  apiRequest<T>(path, 'GET', undefined, onUnauthorized);

export const apiPost = <T = any>(path: string, body: unknown, onUnauthorized?: () => void) =>
  apiRequest<T>(path, 'POST', body, onUnauthorized);

export const apiPatch = <T = any>(path: string, body: unknown, onUnauthorized?: () => void) =>
  apiRequest<T>(path, 'PATCH', body, onUnauthorized);

export const apiDelete = <T = any>(path: string, onUnauthorized?: () => void) =>
  apiRequest<T>(path, 'DELETE', undefined, onUnauthorized);

/** Normaliza respostas que podem vir como array puro ou embrulhadas. */
export function asArray<T = any>(data: any, ...keys: string[]): T[] {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}
