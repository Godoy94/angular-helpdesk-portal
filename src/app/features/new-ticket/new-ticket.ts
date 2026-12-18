import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { startWith } from 'rxjs';
import { HelpdeskApi, apiErrorMessage } from '../../core/api.service';
import { suggestArticles } from '../../core/kb';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  Category,
  LEVELS,
  LEVEL_LABELS,
  Level,
  PRIORITY_LABELS,
  SLA_HOURS,
} from '../../core/models';
import { priorityFromMatrix, slaDeadline } from '../../core/sla';
import { TicketStore } from '../../core/ticket.store';
import { corporateEmailValidator, nextProtocol, notBlankValidator, tagValidator, trimmedMinLength } from '../../core/validators';
import { KB_ARTICLES } from '../../core/seed';

@Component({
  selector: 'app-new-ticket',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-header">
      <div>
        <h1>Abrir Chamado</h1>
        <p>Descreva o problema. A prioridade e o prazo de SLA são calculados automaticamente.</p>
      </div>
    </header>

    <div class="grid">
      <form class="card form" [formGroup]="form" (ngSubmit)="submit()" novalidate aria-labelledby="dados-titulo">
        <h2 id="dados-titulo">Dados do chamado</h2>

        <div class="row">
          <div class="field">
            <label for="nome">Nome do solicitante *</label>
            <input id="nome" formControlName="requesterName" autocomplete="name" [attr.aria-invalid]="invalid('requesterName')" aria-describedby="nome-erro" />
            @if (invalid('requesterName')) {<span id="nome-erro" class="error-text">Informe o nome do solicitante.</span>}
          </div>
          <div class="field">
            <label for="email">E-mail corporativo *</label>
            <input id="email" type="email" formControlName="requesterEmail" autocomplete="email" placeholder="nome@empresa.com.br" [attr.aria-invalid]="invalid('requesterEmail')" aria-describedby="email-erro" />
            @if (invalid('requesterEmail')) {
              <span id="email-erro" class="error-text">
                @if (form.controls.requesterEmail.hasError('corporateEmail')) {
                  Use um e-mail corporativo (provedores gratuitos não são aceitos).
                } @else {
                  Informe um e-mail válido.
                }
              </span>
            }
          </div>
        </div>

        <div class="field">
          <label for="assunto">Assunto *</label>
          <input id="assunto" formControlName="subject" placeholder="Ex.: Não consigo conectar na VPN" [attr.aria-invalid]="invalid('subject')" aria-describedby="assunto-erro" />
          @if (invalid('subject')) {<span id="assunto-erro" class="error-text">Informe um assunto com pelo menos 5 caracteres.</span>}
        </div>

        <div class="field">
          <label for="categoria">Categoria *</label>
          <select id="categoria" formControlName="category">
            @for (c of categories; track c) {<option [value]="c">{{ categoryLabels[c] }}</option>}
          </select>
        </div>

        <div class="field">
          <label for="descricao">Descrição *</label>
          <textarea id="descricao" rows="5" formControlName="description" placeholder="Explique o que aconteceu, quando começou e quem é afetado." [attr.aria-invalid]="invalid('description')" aria-describedby="descricao-ajuda"></textarea>
          <small id="descricao-ajuda" [class.error-text]="invalid('description')" class="muted">
            Mínimo de 20 caracteres · {{ value().description?.length ?? 0 }}/20
          </small>
        </div>

        <fieldset class="matrix">
          <legend>Matriz Impacto x Urgência</legend>
          <div class="row">
            <div class="field">
              <span class="field-label" id="impacto-label">Impacto</span>
              <div class="segmented" role="radiogroup" aria-labelledby="impacto-label">
                @for (l of levels; track l) {
                  <label [class.active]="value().impact === l">
                    <input type="radio" formControlName="impact" [value]="l" />
                    {{ levelLabels[l] }}
                  </label>
                }
              </div>
            </div>
            <div class="field">
              <span class="field-label" id="urgencia-label">Urgência</span>
              <div class="segmented" role="radiogroup" aria-labelledby="urgencia-label">
                @for (l of levels; track l) {
                  <label [class.active]="value().urgency === l">
                    <input type="radio" formControlName="urgency" [value]="l" />
                    {{ levelLabels[l] }}
                  </label>
                }
              </div>
            </div>
          </div>
        </fieldset>

        <fieldset class="tags" formArrayName="tags">
          <legend>Tags</legend>
          @for (ctrl of tags.controls; track ctrl; let i = $index) {
            <div class="tag-row">
              <label [for]="'tag-' + i" class="sr-only">Tag {{ i + 1 }}</label>
              <input [id]="'tag-' + i" [formControlName]="i" placeholder="Ex.: vpn" />
              <button type="button" class="btn btn-ghost" (click)="removeTag(i)" [attr.aria-label]="'Remover tag ' + (i + 1)">Remover</button>
              @if (ctrl.invalid && ctrl.touched) {<span class="error-text">Use de 2 a 20 letras, números ou hífen.</span>}
            </div>
          }
          @if (tags.length < 5) {
            <button type="button" class="btn btn-ghost add-tag" (click)="addTag()">+ Adicionar tag</button>
          }
        </fieldset>

        @if (submitError(); as err) {<p class="error-text" role="alert">{{ err }}</p>}

        <div class="actions">
          <a routerLink="/chamados" class="btn btn-ghost">Cancelar</a>
          <button type="submit" class="btn btn-primary" [disabled]="submitting()">Abrir chamado</button>
        </div>
      </form>

      <aside class="side">
        <section class="card preview" aria-labelledby="preview-titulo" aria-live="polite">
          <h2 id="preview-titulo">Prévia</h2>
          <dl>
            <div><dt>Protocolo</dt><dd class="protocol">{{ protocolPreview() }}</dd></div>
            <div><dt>Prioridade calculada</dt><dd><span class="badge" [class]="'badge prio-' + priority()">{{ priorityLabels[priority()] }}</span></dd></div>
            <div><dt>SLA de resolução</dt><dd>{{ slaHours[priority()] }} horas</dd></div>
            <div><dt>Prazo estimado</dt><dd>{{ deadline() | date: "dd/MM/yyyy 'às' HH:mm" }}</dd></div>
          </dl>
        </section>

        <section class="card kb" aria-labelledby="kb-titulo">
          <h2 id="kb-titulo">Talvez isto resolva</h2>
          <p class="muted">Artigos sugeridos com base no assunto e na categoria.</p>
          @if (suggestions().length > 0) {
            <ul>
              @for (a of suggestions(); track a.id) {
                <li>
                  <a [routerLink]="['/base-conhecimento', a.slug]" target="_blank" rel="noopener">{{ a.title }}</a>
                  <small class="muted">{{ a.summary }}</small>
                </li>
              }
            </ul>
          } @else {
            <p class="muted empty">Digite o assunto para ver sugestões da base de conhecimento.</p>
          }
        </section>
      </aside>
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 20px; align-items: start; }
    .form { padding: 22px; display: grid; gap: 16px; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    fieldset { border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px 14px; margin: 0; }
    legend { font-weight: 600; font-size: 0.88rem; padding: 0 6px; }
    .segmented { display: flex; gap: 6px; }
    .segmented label { flex: 1; text-align: center; border: 1px solid var(--border); border-radius: 8px; padding: 7px 8px; cursor: pointer; font-weight: 500; position: relative; }
    .segmented label.active { background: var(--primary-soft); border-color: var(--primary); color: var(--primary); }
    .segmented input { position: absolute; opacity: 0; width: 1px; height: 1px; }
    .segmented label:has(input:focus-visible) { outline: 3px solid var(--primary); outline-offset: 2px; }
    .tag-row { display: grid; grid-template-columns: 1fr auto; gap: 8px; margin-bottom: 8px; }
    .tag-row .error-text { grid-column: 1 / -1; }
    .add-tag { justify-self: start; }
    .actions { display: flex; justify-content: flex-end; gap: 10px; }
    .side { display: grid; gap: 16px; }
    .preview, .kb { padding: 18px; }
    dl { margin: 12px 0 0; display: grid; gap: 12px; }
    dt { font-size: 0.76rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--muted); font-weight: 600; }
    dd { margin: 3px 0 0; }
    .protocol { font-weight: 700; color: var(--primary); }
    .kb ul { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 12px; }
    .kb li a { font-weight: 600; text-decoration: none; }
    .kb li small { display: block; }
    .empty { font-size: 0.88rem; }
    @media (max-width: 980px) { .grid { grid-template-columns: 1fr; } }
    @media (max-width: 600px) { .row { grid-template-columns: 1fr; } }
  `,
})
export class NewTicket {
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(HelpdeskApi);
  private readonly store = inject(TicketStore);
  private readonly router = inject(Router);

  readonly categories = CATEGORIES;
  readonly levels = LEVELS;
  readonly categoryLabels = CATEGORY_LABELS;
  readonly levelLabels = LEVEL_LABELS;
  readonly priorityLabels = PRIORITY_LABELS;
  readonly slaHours = SLA_HOURS;

  readonly form = this.fb.nonNullable.group({
    requesterName: ['', [Validators.required, notBlankValidator, Validators.minLength(3)]],
    requesterEmail: ['', [Validators.required, corporateEmailValidator]],
    subject: ['', [Validators.required, notBlankValidator, trimmedMinLength(5)]],
    category: this.fb.nonNullable.control<Category>('infraestrutura', Validators.required),
    description: ['', [Validators.required, trimmedMinLength(20)]],
    impact: this.fb.nonNullable.control<Level>('medio', Validators.required),
    urgency: this.fb.nonNullable.control<Level>('medio', Validators.required),
    tags: this.fb.array<FormControl<string>>([]),
  });

  get tags(): FormArray<FormControl<string>> {
    return this.form.controls.tags;
  }

  private readonly formValue = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: this.form.getRawValue(),
  });
  readonly value = computed(() => this.formValue());

  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly submitted = signal(false);

  readonly priority = computed(() => priorityFromMatrix(this.value().impact ?? 'medio', this.value().urgency ?? 'medio'));
  readonly deadline = computed(() => slaDeadline(new Date(), this.priority()));

  readonly protocolPreview = computed(() => {
    const protocols = this.store.tickets().map((t) => t.protocol);
    return nextProtocol(protocols, new Date().getFullYear());
  });

  readonly suggestions = computed(() =>
    suggestArticles(KB_ARTICLES, this.value().subject ?? '', this.value().category ?? '', 3),
  );

  constructor() {
    this.store.load();
  }

  invalid(name: 'requesterName' | 'requesterEmail' | 'subject' | 'description'): boolean {
    const ctrl = this.form.controls[name];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  addTag(): void {
    if (this.tags.length >= 5) return;
    this.tags.push(this.fb.nonNullable.control('', [tagValidator]));
  }

  removeTag(index: number): void {
    this.tags.removeAt(index);
  }

  submit(): void {
    this.submitted.set(true);
    this.submitError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    this.submitting.set(true);
    this.api
      .createTicket({
        ...raw,
        tags: raw.tags.map((t) => t.trim()).filter(Boolean),
      })
      .subscribe({
        next: (ticket) => {
          this.store.upsert(ticket);
          this.submitting.set(false);
          void this.router.navigate(['/chamados', ticket.protocol]);
        },
        error: (err: unknown) => {
          this.submitError.set(apiErrorMessage(err, 'Não foi possível abrir o chamado.'));
          this.submitting.set(false);
        },
      });
  }
}
