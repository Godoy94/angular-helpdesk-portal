import { InjectionToken } from '@angular/core';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements KeyValueStorage {
  private readonly data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/** localStorage com fallback em memória quando indisponível (modo privado, SSR, testes). */
export const APP_STORAGE = new InjectionToken<KeyValueStorage>('APP_STORAGE', {
  providedIn: 'root',
  factory: () => {
    try {
      if (typeof localStorage !== 'undefined') {
        const probe = '__atendedesk_probe__';
        localStorage.setItem(probe, '1');
        localStorage.removeItem(probe);
        return localStorage;
      }
    } catch {
      // storage bloqueado
    }
    return new MemoryStorage();
  },
});

export function readJson<T>(storage: KeyValueStorage, key: string): T | null {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeJson(storage: KeyValueStorage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // ignora falhas de escrita (cota excedida etc.)
  }
}
