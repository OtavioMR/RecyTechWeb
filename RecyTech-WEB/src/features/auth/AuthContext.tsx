import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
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

  const clearSession = useCallback(() => {
    localStorage.removeItem(USER_TOKEN_KEY);
    setUser(null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'admin' });
  }, []);

  const refreshSession = useCallback(async () => {
    const token = localStorage.getItem(USER_TOKEN_KEY);
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await authService.getMe();
      if (me.role !== Role.USUARIO && me.role !== Role.CATADOR) {
        clearSession();
        return;
      }
      setUser(me);
    } catch {
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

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
    clearSession();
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
    }),
    [user, isLoading, loginUsuario, loginCatador, logout, refreshSession],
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
