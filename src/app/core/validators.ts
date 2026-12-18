import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const FREE_EMAIL_DOMAINS: readonly string[] = [
  'gmail.com',
  'hotmail.com',
  'outlook.com',
  'yahoo.com',
  'yahoo.com.br',
  'icloud.com',
  'live.com',
  'bol.com.br',
  'uol.com.br',
];

const EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

export function isCorporateEmail(value: string): boolean {
  const email = value.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return false;
  const domain = email.split('@')[1];
  return !FREE_EMAIL_DOMAINS.includes(domain);
}

/** Exige e-mail válido de domínio corporativo (rejeita provedores gratuitos). */
export const corporateEmailValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = (control.value ?? '') as string;
  if (!value.trim()) return null;
  if (!EMAIL_RE.test(value.trim())) return { email: true };
  return isCorporateEmail(value) ? null : { corporateEmail: true };
};

/** Comprimento mínimo ignorando espaços nas extremidades. */
export function trimmedMinLength(min: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').trim();
    if (!value) return null;
    return value.length < min ? { trimmedMinLength: { requiredLength: min, actualLength: value.length } } : null;
  };
}

/** Não permite texto composto apenas por espaços. */
export const notBlankValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;
  if (value === null || value === undefined || value === '') return null;
  return String(value).trim().length === 0 ? { blank: true } : null;
};

/** Tag: letras, números, hífen; 2 a 20 caracteres. */
export const tagValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = String(control.value ?? '').trim();
  if (!value) return null;
  return /^[\p{L}\p{N}-]{2,20}$/u.test(value) ? null : { tag: true };
};

export const PROTOCOL_RE = /^ATD-\d{4}-\d{4}$/;

export function nextProtocol(existing: readonly string[], year = new Date().getFullYear()): string {
  const prefix = `ATD-${year}-`;
  const max = existing
    .filter((p) => p.startsWith(prefix))
    .map((p) => Number(p.slice(prefix.length)))
    .filter((n) => Number.isFinite(n))
    .reduce((acc, n) => Math.max(acc, n), 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}
