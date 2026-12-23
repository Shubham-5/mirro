const KEY = 'mirro:token';

/**
 * A `?token=` in the address logs in this tab only. Tests use it to open one board as several
 * users side by side. It is removed from the address straight away so it is not copied or shared.
 */
export function takeTokenFromAddress(): void {
  const url = new URL(window.location.href);
  const token = url.searchParams.get('token');
  if (!token) return;
  sessionStorage.setItem(KEY, token);
  url.searchParams.delete('token');
  window.history.replaceState(null, '', url);
}

export const getToken = () => sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);

export function saveToken(token: string): void {
  sessionStorage.removeItem(KEY);
  localStorage.setItem(KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
}
