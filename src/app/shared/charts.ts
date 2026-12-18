import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export interface BarDatum {
  label: string;
  value: number;
  secondary?: number;
}

@Component({
  selector: 'app-bar-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart">
      <figcaption class="sr-only">{{ caption() }}</figcaption>
      <ul>
        @for (row of rows(); track row.label) {
          <li>
            <span class="label">{{ row.label }}</span>
            <span class="tracks" aria-hidden="true">
              <span class="track"><span class="bar" [style.width.%]="row.pct"></span></span>
              @if (row.secondaryPct !== null) {
                <span class="track"><span class="bar secondary" [style.width.%]="row.secondaryPct"></span></span>
              }
            </span>
            <span class="value">
              {{ row.value }}@if (row.secondary !== undefined) {<span class="muted"> / {{ row.secondary }}</span>}
            </span>
          </li>
        }
      </ul>
      @if (secondaryLabel()) {
        <div class="legend" aria-hidden="true">
          <span><i class="swatch"></i>{{ primaryLabel() }}</span>
          <span><i class="swatch secondary"></i>{{ secondaryLabel() }}</span>
        </div>
      }
      <table class="sr-only">
        <caption>{{ caption() }}</caption>
        <tbody>
          @for (row of rows(); track row.label) {
            <tr>
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.value }}</td>
              @if (row.secondary !== undefined) {<td>{{ row.secondary }}</td>}
            </tr>
          }
        </tbody>
      </table>
    </figure>
  `,
  styles: `
    .chart { margin: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    li { display: grid; grid-template-columns: 130px 1fr 64px; align-items: center; gap: 10px; }
    .label { font-size: 0.86rem; color: var(--muted); }
    .tracks { display: grid; gap: 3px; }
    .track { display: block; height: 10px; background: var(--surface-2); border-radius: 999px; overflow: hidden; }
    .bar { display: block; height: 100%; background: var(--primary); border-radius: 999px; transition: width 0.4s ease; }
    .bar.secondary { background: var(--warn); }
    .value { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; }
    .legend { display: flex; gap: 16px; margin-top: 12px; font-size: 0.8rem; color: var(--muted); }
    .swatch { display: inline-block; width: 10px; height: 10px; border-radius: 3px; background: var(--primary); margin-right: 6px; }
    .swatch.secondary { background: var(--warn); }
    @media (max-width: 520px) { li { grid-template-columns: 96px 1fr 52px; } }
  `,
})
export class BarChart {
  readonly data = input.required<BarDatum[]>();
  readonly caption = input('Gráfico de barras');
  readonly primaryLabel = input('Resolvidos');
  readonly secondaryLabel = input('');

  readonly rows = computed(() => {
    const data = this.data();
    const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.secondary ?? 0)));
    return data.map((d) => ({
      ...d,
      pct: Math.round((d.value / max) * 100),
      secondaryPct: d.secondary === undefined ? null : Math.round((d.secondary / max) * 100),
    }));
  });
}

export interface DonutDatum {
  label: string;
  value: number;
  color: string;
}

@Component({
  selector: 'app-donut-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="donut">
      <svg viewBox="0 0 42 42" role="img" [attr.aria-label]="caption() + ': ' + summary()">
        <circle class="bg" cx="21" cy="21" r="15.9155"></circle>
        @for (seg of segments(); track seg.label) {
          <circle
            class="seg"
            cx="21"
            cy="21"
            r="15.9155"
            [attr.stroke]="seg.color"
            [attr.stroke-dasharray]="seg.dash"
            [attr.stroke-dashoffset]="seg.offset"
          ></circle>
        }
        <text x="21" y="20.5" class="total">{{ total() }}</text>
        <text x="21" y="25.5" class="total-label">chamados</text>
      </svg>
      <ul class="legend">
        @for (seg of segments(); track seg.label) {
          <li>
            <i class="swatch" [style.background]="seg.color" aria-hidden="true"></i>
            <span>{{ seg.label }}</span>
            <strong>{{ seg.value }}</strong>
            <span class="muted">({{ seg.pct }}%)</span>
          </li>
        }
      </ul>
    </figure>
  `,
  styles: `
    .donut { margin: 0; display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
    svg { width: 170px; height: 170px; flex: none; transform: rotate(-90deg); }
    circle { fill: none; stroke-width: 5; }
    .bg { stroke: var(--surface-2); }
    .seg { transition: stroke-dasharray 0.4s ease; }
    text { transform: rotate(90deg); transform-origin: 21px 21px; text-anchor: middle; fill: var(--text); }
    .total { font-size: 6px; font-weight: 700; }
    .total-label { font-size: 2.6px; fill: var(--muted); }
    .legend { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; flex: 1; min-width: 180px; }
    .legend li { display: flex; align-items: center; gap: 8px; font-size: 0.88rem; }
    .legend strong { margin-left: auto; }
    .swatch { width: 10px; height: 10px; border-radius: 3px; }
  `,
})
export class DonutChart {
  readonly data = input.required<DonutDatum[]>();
  readonly caption = input('Distribuição');

  readonly total = computed(() => this.data().reduce((acc, d) => acc + d.value, 0));

  readonly segments = computed(() => {
    const total = this.total();
    let acc = 0;
    return this.data().map((d) => {
      const pct = total === 0 ? 0 : (d.value / total) * 100;
      const seg = {
        ...d,
        pct: Math.round(pct),
        dash: `${pct} ${100 - pct}`,
        offset: 25 - acc,
      };
      acc += pct;
      return seg;
    });
  });

  readonly summary = computed(() => this.segments().map((s) => `${s.label} ${s.value}`).join(', '));
}
