export const AUTH_TOKEN_CACHE_KEY = 'token'

interface LocalStorageGlobal {
  localStorage?: {
    getItem: (key: string) => string | null
  }
}

export function getAuthToken(): string | null {
  const storage = (globalThis as typeof globalThis & LocalStorageGlobal).localStorage

  return storage?.getItem(AUTH_TOKEN_CACHE_KEY) ?? null
}
