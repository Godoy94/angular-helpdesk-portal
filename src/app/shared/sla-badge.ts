import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ClockService } from '../core/clock.service';
import { Ticket } from '../core/models';
import { slaInfo } from '../core/sla';

@Component({
  selector: 'app-sla-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="sla" [class]="'sla sla-' + info().state" [attr.title]="'Prazo: ' + dueLabel()">
      <span class="dot" aria-hidden="true"></span>
      {{ info().label }}
    </span>
  `,
  styles: `
    .sla {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border-radius: 999px;
      padding: 2px 10px;
      font-size: 0.78rem;
      font-weight: 600;
      white-space: nowrap;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
    .sla-ok, .sla-met { background: var(--ok-bg); color: var(--ok); }
    .sla-warning { background: var(--warn-bg); color: var(--warn); }
    .sla-breached, .sla-missed { background: var(--danger-bg); color: var(--danger); }
  `,
})
export class SlaBadge {
  readonly ticket = input.required<Ticket>();
  private readonly clock = inject(ClockService);
  readonly info = computed(() => slaInfo(this.ticket(), this.clock.now()));
  readonly dueLabel = computed(() =>
    new Date(this.ticket().slaDueAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }),
  );
}
