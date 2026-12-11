import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { parseApiError } from './errors';
import { clearSessionHint, hasSessionHint, type AuthScope } from './session';

export type { AuthScope } from './session';

// Fallback para localhost somente em desenvolvimento; o build de produção exige VITE_API_URL (vite.config.ts).
export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:3000' : '');

/**
 * Evento customizado disparado quando a sessão não pode mais ser renovada (refresh recusado).
 * Permite que `AuthProvider` e `AdminAuthProvider` limpem suas sessões de forma isolada.
 */
export const AUTH_EXPIRED_EVENT = 'recytech:auth-expired';

/** Endpoints de autenticação: um 401 neles nunca dispara renovação de sessão. */
const AUTH_ENDPOINT = /\/auth\/(login|refresh|logout)/;

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/**
 * Cliente HTTP com sessão por cookies HttpOnly (`withCredentials`). O header `X-Auth-Scope`
 * escolhe o cookie do escopo no servidor e, por ser customizado, força preflight CORS
 * (camada extra de proteção CSRF). Em 401 tenta uma única renovação (`POST /auth/refresh`,
 * compartilhada entre requisições concorrentes) e refaz a requisição original.
 */
function createScopedHttpClient(scope: AuthScope): AxiosInstance {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15_000,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Auth-Scope': scope,
    },
  });

  let refreshInFlight: Promise<boolean> | null = null;

  /** `true` renovou; `false` sessão recusada (401/403); lança em falha transitória (rede/5xx/429). */
  const refreshSession = (): Promise<boolean> => {
    refreshInFlight ??= instance
      .post('/auth/refresh', {}, { _retried: true } as RetriableConfig)
      .then(() => true)
      .catch((error) => {
        const status = error?.response?.status;
        if (status === 401 || status === 403) return false;
        throw error;
      })
      .finally(() => {
        refreshInFlight = null;
      });
    return refreshInFlight;
  };

  instance.interceptors.response.use(
    (response) => response,
    async (error) => {
      const config = error?.config as RetriableConfig | undefined;
      const status = error?.response?.status;
      const requestUrl = String(config?.url ?? '');

      if (status === 401 && config && !config._retried && !AUTH_ENDPOINT.test(requestUrl) && hasSessionHint(scope)) {
        config._retried = true;
        try {
          if (await refreshSession()) {
            return await instance.request(config);
          }
          // Refresh recusado: a sessão realmente acabou.
          clearSessionHint(scope);
          window.dispatchEvent(new CustomEvent<{ scope: AuthScope }>(AUTH_EXPIRED_EVENT, { detail: { scope } }));
        } catch (retryError) {
          // Falha transitória na renovação ou na repetição: mantém a sessão e propaga o erro.
          return Promise.reject(parseApiError(retryError));
        }
      }

      return Promise.reject(parseApiError(error));
    },
  );

  return instance;
}

/** Cliente exclusivo para Moradores e Catadores (cookies `recytech_*`). */
export const apiClient = createScopedHttpClient('user');

/** Cliente exclusivo para o Painel Administrativo (cookies `recytech_adm_*`), sessão totalmente separada. */
export const adminApiClient = createScopedHttpClient('admin');
