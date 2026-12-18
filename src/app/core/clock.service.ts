import { Injectable, Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map, startWith } from 'rxjs';

/** Relógio reativo: emite o timestamp atual a cada 30s via RxJS interval. */
@Injectable({ providedIn: 'root' })
export class ClockService {
  readonly now: Signal<number> = toSignal(
    interval(30_000).pipe(
      startWith(0),
      map(() => Date.now()),
    ),
    { initialValue: Date.now() },
  );
}
