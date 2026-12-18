import { Injectable, effect, inject, signal } from '@angular/core';
import { APP_STORAGE } from './storage';

export type Theme = 'light' | 'dark';
export const THEME_KEY = 'atendedesk:theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly storage = inject(APP_STORAGE);
  private readonly _theme = signal<Theme>(this.initial());
  readonly theme = this._theme.asReadonly();

  constructor() {
    effect(() => {
      const theme = this._theme();
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-theme', theme);
      }
      try {
        this.storage.setItem(THEME_KEY, theme);
      } catch {
        // ignora
      }
    });
  }

  toggle(): void {
    this._theme.update((t) => (t === 'light' ? 'dark' : 'light'));
  }

  set(theme: Theme): void {
    this._theme.set(theme);
  }

  private initial(): Theme {
    const saved = this.storage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    return 'light';
  }
}
