import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { InjectionToken, inject } from '@angular/core';
import { delay, mergeMap, of, throwError, timer } from 'rxjs';
import { ApiError, MOCK_BACKEND } from './mock-backend';

/** Latência simulada em ms (zerada nos testes). */
export const API_LATENCY_MS = new InjectionToken<number>('API_LATENCY_MS', {
  providedIn: 'root',
  factory: () => 250,
});

/**
 * Intercepta chamadas `/api/*` e responde com o backend simulado,
 * persistido em localStorage. Não há servidor real nem chaves de API.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);

  const backend = inject(MOCK_BACKEND);
  const wait = inject(API_LATENCY_MS);
  const path = req.url.split('?')[0];

  try {
    const result = backend.handle(req.method, path, req.body);
    return of(new HttpResponse({ status: result.status, body: structuredClone(result.body), url: req.url })).pipe(
      delay(wait),
    );
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Erro interno';
    return timer(wait).pipe(
      mergeMap(() => throwError(() => new HttpErrorResponse({ status, error: { message }, url: req.url }))),
    );
  }
};
