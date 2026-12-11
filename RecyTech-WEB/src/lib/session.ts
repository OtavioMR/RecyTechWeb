/**
 * Indicador NÃO sensível de que existe uma sessão neste navegador ("1" ou ausente).
 *
 * Os tokens de acesso/renovação vivem exclusivamente em cookies HttpOnly (inacessíveis ao
 * JavaScript, portanto fora do alcance de XSS). Este indicador serve apenas para:
 *  - evitar chamadas à API em visitantes anônimos;
 *  - sincronizar login/logout entre abas (evento `storage`).
 * Nunca autentica nada: a autoridade é sempre o cookie validado pelo servidor.
 */
export type AuthScope = 'user' | 'admin';

const HINT_KEYS: Record<AuthScope, string> = {
  user: 'recytech_session_user',
  admin: 'recytech_session_admin',
};

export const sessionHintKey = (scope: AuthScope): string => HINT_KEYS[scope];

export function hasSessionHint(scope: AuthScope): boolean {
  try {
    return localStorage.getItem(HINT_KEYS[scope]) === '1';
  } catch {
    return false;
  }
}

export function setSessionHint(scope: AuthScope): void {
  try {
    localStorage.setItem(HINT_KEYS[scope], '1');
  } catch {
    /* armazenamento indisponível: a sessão por cookie continua funcionando */
  }
}

export function clearSessionHint(scope: AuthScope): void {
  try {
    localStorage.removeItem(HINT_KEYS[scope]);
  } catch {
    /* ignorado */
  }
}
