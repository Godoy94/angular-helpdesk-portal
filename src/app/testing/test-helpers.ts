import { EnvironmentProviders, Provider } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { API_LATENCY_MS, mockApiInterceptor } from '../core/mock-api.interceptor';
import { APP_STORAGE, MemoryStorage } from '../core/storage';

/** Provedores de teste: storage em memória + API simulada sem latência. */
export function provideTestApi(storage = new MemoryStorage()): { providers: (Provider | EnvironmentProviders)[]; storage: MemoryStorage } {
  return {
    storage,
    providers: [
      provideHttpClient(withInterceptors([mockApiInterceptor])),
      { provide: APP_STORAGE, useValue: storage },
      { provide: API_LATENCY_MS, useValue: 0 },
    ],
  };
}
