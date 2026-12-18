import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { KbArticle, Ticket, TicketInput, TicketStatus } from './models';
import { AssignPayload, Metrics, ReplyPayload, Vote } from './mock-backend';

export type ArticleDetail = KbArticle & { vote: Vote | null };

export function apiErrorMessage(error: unknown, fallback = 'Não foi possível concluir a operação.'): string {
  if (error instanceof HttpErrorResponse) {
    const message = (error.error as { message?: string } | null)?.message;
    if (message) return message;
  }
  return fallback;
}

/** Cliente HTTP da API simulada do AtendeDesk. */
@Injectable({ providedIn: 'root' })
export class HelpdeskApi {
  private readonly http = inject(HttpClient);

  listTickets(): Observable<Ticket[]> {
    return this.http.get<Ticket[]>('/api/tickets');
  }

  getTicket(idOrProtocol: string): Observable<Ticket> {
    return this.http.get<Ticket>(`/api/tickets/${encodeURIComponent(idOrProtocol)}`);
  }

  createTicket(input: TicketInput): Observable<Ticket> {
    return this.http.post<Ticket>('/api/tickets', input);
  }

  reply(id: string, payload: ReplyPayload): Observable<Ticket> {
    return this.http.post<Ticket>(`/api/tickets/${encodeURIComponent(id)}/reply`, payload);
  }

  changeStatus(id: string, status: TicketStatus, author?: string): Observable<Ticket> {
    return this.http.patch<Ticket>(`/api/tickets/${encodeURIComponent(id)}/status`, { status, author });
  }

  assign(id: string, payload: AssignPayload): Observable<Ticket> {
    return this.http.patch<Ticket>(`/api/tickets/${encodeURIComponent(id)}/assign`, payload);
  }

  listArticles(): Observable<KbArticle[]> {
    return this.http.get<KbArticle[]>('/api/kb');
  }

  getArticle(slug: string): Observable<ArticleDetail> {
    return this.http.get<ArticleDetail>(`/api/kb/${encodeURIComponent(slug)}`);
  }

  voteArticle(slug: string, vote: Vote): Observable<KbArticle & { vote: Vote }> {
    return this.http.post<KbArticle & { vote: Vote }>(`/api/kb/${encodeURIComponent(slug)}/vote`, { vote });
  }

  metrics(): Observable<Metrics> {
    return this.http.get<Metrics>('/api/metrics');
  }

  reset(): Observable<Ticket[]> {
    return this.http.post<Ticket[]>('/api/reset', {});
  }
}
