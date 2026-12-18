import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card box">
      <h1>Página não encontrada</h1>
      <p class="muted">O endereço acessado não existe no AtendeDesk.</p>
      <a routerLink="/painel" class="btn btn-primary">Voltar ao painel</a>
    </section>
  `,
  styles: `.box { padding: 40px; text-align: center; display: grid; gap: 12px; justify-items: center; }`,
})
export class NotFound {}
