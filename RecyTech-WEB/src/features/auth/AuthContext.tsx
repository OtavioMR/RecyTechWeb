import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { parseApiError } from '@/lib/errors';
import { AUTH_EXPIRED_EVENT, USER_TOKEN_KEY, type AuthScope } from '@/lib/http';
import { queryClient } from '@/lib/queryClient';
import { Role, type AuthenticatedUser, type LoginPayload } from '@/types/api';
import { authService } from './auth.service';

interface AuthContextValue {
  user: AuthenticatedUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  loginUsuario: (payload: LoginPayload) => Promise<AuthenticatedUser>;
  loginCatador: (payload: LoginPayload) => Promise<AuthenticatedUser>;
  logout: () => void;
  refreshSession: () => Promise<void>;
  /** Verdadeiro quando há token salvo mas não foi possível validar a sessão (rede/429/5xx). */
  sessionError: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Provedor de sessão para Moradores (`usuario`) e Catadores (`catador`).
 *
 * Isola o token em `recytech_user_token` e rejeita tokens administrativos,
 * garantindo separação estrita entre a operação de campo e o painel de governança.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);

  const clearSession = useCallback(() => {
    localStorage.removeItem(USER_TOKEN_KEY);
    setUser(null);
    setSessionError(false);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'admin' });
  }, []);

  const refreshSessionInternal = useCallback(
    async (signal?: AbortSignal) => {
      const token = localStorage.getItem(USER_TOKEN_KEY);
      if (!token) {
        setUser(null);
        setSessionError(false);
        setIsLoading(false);
        return;
      }

      const BACKOFF_MS = [1000, 2000, 4000];
      try {
        for (let attempt = 0; ; attempt += 1) {
          try {
            const me = await authService.getMe({ signal });
            if (signal?.aborted) return;
            setSessionError(false);
            if (me.role !== Role.USUARIO && me.role !== Role.CATADOR) {
              clearSession();
              return;
            }
            setUser(me);
            return;
          } catch (err) {
            // Aborto (reload rápido / desmontagem): não decide nada sobre a sessão.
            if (signal?.aborted) return;

            // Só encerra a sessão com 401/403 confirmado para o mesmo token enviado.
            const parsed = parseApiError(err);
            if (parsed.status === 401 || parsed.status === 403) {
              if (localStorage.getItem(USER_TOKEN_KEY) === token) {
                setSessionError(false);
                clearSession();
              }
              return;
            }

            // Erro transitório (429/5xx/rede/timeout): retenta com backoff mantendo o token.
            if (attempt >= BACKOFF_MS.length) {
              setSessionError(true);
              return;
            }
            await new Promise((resolve) => setTimeout(resolve, BACKOFF_MS[attempt]));
            if (signal?.aborted) return;
          }
        }
      } finally {
        if (!signal?.aborted) setIsLoading(false);
      }
    },
    [clearSession],
  );

  const refreshSession = useCallback(async () => {
    if (localStorage.getItem(USER_TOKEN_KEY)) {
      setSessionError(false);
      setIsLoading(true);
    }
    await refreshSessionInternal();
  }, [refreshSessionInternal]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshSessionInternal(controller.signal);
    return () => controller.abort();
  }, [refreshSessionInternal]);

  // Sincroniza login/logout entre abas (REC-24).
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== USER_TOKEN_KEY) return;
      if (!localStorage.getItem(USER_TOKEN_KEY)) {
        setUser(null);
        setSessionError(false);
        setIsLoading(false);
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'admin' });
        return;
      }
      void refreshSessionInternal();
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [refreshSessionInternal]);

  useEffect(() => {
    const handleExpired = (event: Event) => {
      const custom = event as CustomEvent<{ scope: AuthScope }>;
      if (custom.detail?.scope === 'user') {
        clearSession();
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [clearSession]);

  const loginUsuario = useCallback(async (payload: LoginPayload) => {
    const res = await authService.loginUsuario(payload);
    localStorage.setItem(USER_TOKEN_KEY, res.access_token);
    const authenticated: AuthenticatedUser = {
      id: res.usuario.id,
      nomeCompleto: res.usuario.nomeCompleto,
      email: res.usuario.email,
      avatarUrl: res.usuario.avatarUrl ?? null,
      role: Role.USUARIO,
    };
    setUser(authenticated);
    return authenticated;
  }, []);

  const loginCatador = useCallback(async (payload: LoginPayload) => {
    const res = await authService.loginCatador(payload);
    localStorage.setItem(USER_TOKEN_KEY, res.access_token);
    const authenticated: AuthenticatedUser = {
      id: res.catador.id,
      nomeCompleto: res.catador.nomeCompleto,
      email: res.catador.email,
      avatarUrl: res.catador.avatarUrl ?? null,
      role: Role.CATADOR,
    };
    setUser(authenticated);
    return authenticated;
  }, []);

  const logout = useCallback(() => {
    const token = localStorage.getItem(USER_TOKEN_KEY);
    clearSession();
    // Revoga o token no servidor (REC-08), sem bloquear a UI.
    if (token) void authService.logout(token, 'user');
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      loginUsuario,
      loginCatador,
      logout,
      refreshSession,
      sessionError,
    }),
    [user, isLoading, loginUsuario, loginCatador, logout, refreshSession, sessionError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook de acesso à sessão de Morador ou Catador.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
