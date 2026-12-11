import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { parseApiError } from './errors';

// Fallback para localhost somente em desenvolvimento; o build de produção exige VITE_API_URL (vite.config.ts).
export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:3000' : '');

export const USER_TOKEN_KEY = 'recytech_user_token';
export const ADMIN_TOKEN_KEY = 'recytech_admin_token';

export type AuthScope = 'user' | 'admin';

/**
 * Evento customizado disparado quando um token ativo é rejeitado com `401`.
 * Permite que `AuthProvider` e `AdminAuthProvider` limpem suas sessões de forma isolada.
 */
export const AUTH_EXPIRED_EVENT = 'recytech:auth-expired';

function createScopedHttpClient(tokenStorageKey: string, scope: AuthScope): AxiosInstance {
  const instance = axios.create({
    baseURL: API_BASE_URL,
    timeout: 15_000,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
  });

  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem(tokenStorageKey);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error) => {
      const requestUrl = String(error?.config?.url ?? '');
      const status = error?.response?.status;
      const isLoginEndpoint = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/catador/login');

      // Nunca redireciona em 401 oriundo da própria tela de login (credenciais inválidas).
      // Só invalida a sessão se o token enviado na requisição que falhou ainda é o token atual
      // (evita que uma resposta 401 tardia apague um token recém-obtido em novo login).
      const sentAuth = String(
        error?.config?.headers?.Authorization ?? error?.config?.headers?.get?.('Authorization') ?? '',
      );
      const sentToken = sentAuth.replace(/^Bearer\s+/i, '');
      const currentToken = localStorage.getItem(tokenStorageKey);

      if (status === 401 && !isLoginEndpoint && sentToken && sentToken === currentToken) {
        localStorage.removeItem(tokenStorageKey);
        window.dispatchEvent(
          new CustomEvent<{ scope: AuthScope }>(AUTH_EXPIRED_EVENT, {
            detail: { scope },
          }),
        );
      }

      return Promise.reject(parseApiError(error));
    },
  );

  return instance;
}

/**
 * Cliente HTTP exclusivo para Moradores (`usuario`) e Catadores (`catador`).
 * Usa chave de armazenamento isolada (`recytech_user_token`).
 */
export const apiClient = createScopedHttpClient(USER_TOKEN_KEY, 'user');

/**
 * Cliente HTTP exclusivo para o Painel Administrativo (`admin` / `super_admin`).
 * Mantém sessão completamente separada de Moradores e Catadores (`recytech_admin_token`).
 */
export const adminApiClient = createScopedHttpClient(ADMIN_TOKEN_KEY, 'admin');
