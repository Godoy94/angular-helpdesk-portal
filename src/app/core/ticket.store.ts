import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { HelpdeskApi } from './api.service';
import { Ticket } from './models';

/** Estado compartilhado dos chamados (Signals), sincronizado via HttpClient. */
@Injectable({ providedIn: 'root' })
export class TicketStore {
  private readonly api = inject(HelpdeskApi);

  private readonly _tickets = signal<Ticket[]>([]);
  private readonly _loading = signal(false);
  private readonly _loaded = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly tickets = this._tickets.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly loaded = this._loaded.asReadonly();
  readonly error = this._error.asReadonly();

  readonly openCount = computed(
    () => this._tickets().filter((t) => t.status !== 'resolvido' && t.status !== 'fechado').length,
  );

  load(force = false): void {
    if (this._loading() || (this._loaded() && !force)) return;
    this._loading.set(true);
    this._error.set(null);
    this.api.listTickets().subscribe({
      next: (tickets) => {
        this._tickets.set(tickets);
        this._loaded.set(true);
        this._loading.set(false);
      },
      error: () => {
        this._error.set('Não foi possível carregar os chamados.');
        this._loading.set(false);
      },
    });
  }

  byId(idOrProtocol: string): Ticket | undefined {
    const key = idOrProtocol.toUpperCase();
    return this._tickets().find((t) => t.id.toUpperCase() === key || t.protocol === key);
  }

  /** Insere ou substitui um chamado no estado local. */
  upsert(ticket: Ticket): void {
    this._tickets.update((list) => {
      const exists = list.some((t) => t.id === ticket.id);
      return exists ? list.map((t) => (t.id === ticket.id ? ticket : t)) : [ticket, ...list];
    });
  }

  track<T extends Ticket>(source: Observable<T>): Observable<T> {
    return source.pipe(tap((ticket) => this.upsert(ticket)));
  }

  reset(): Observable<Ticket[]> {
    return this.api.reset().pipe(
      tap((tickets) => {
        this._tickets.set(tickets);
        this._loaded.set(true);
      }),
    );
  }
}
