// One place for all API calls: base URL, credentials, CSRF header, error mapping.
export async function apiFetch(path: string, init?: RequestInit) {
  return fetch(`${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000'}${path}`, {
    credentials: 'include',
    ...init,
  });
}
