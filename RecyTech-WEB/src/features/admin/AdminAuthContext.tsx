import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '@/features/auth/auth.service';
import { parseApiError } from '@/lib/errors';
import { AUTH_EXPIRED_EVENT, type AuthScope } from '@/lib/http';
import { clearSessionHint, hasSessionHint, sessionHintKey, setSessionHint } from '@/lib/session';
import { queryClient } from '@/lib/queryClient';
import {
  ADMIN_LEVEL_RANK,
  AdminLevel,
  Role,
  type AdminPermission,
  type Administrador,
  type AuthenticatedUser,
  type LoginPayload,
} from '@/types/api';

interface AdminAuthContextValue {
  admin: AuthenticatedUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  hasPermission: (permission: AdminPermission) => boolean;
  canManageTargetAdmin: (target: Administrador) => boolean;
  loginAdmin: (payload: LoginPayload) => Promise<AuthenticatedUser>;
  logout: () => void;
  refreshAdmin: () => Promise<void>;
  /** Verdadeiro quando há sessão local mas não foi possível validar a sessão (rede/429/5xx). */
  sessionError: boolean;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

/**
 * Provedor de sessão exclusivo do Portal Administrativo (`/admin/*`).
 *
 * Opera com sessão isolada por cookies HttpOnly do escopo `admin` e expõe verificadores de
 * permissão granular e hierarquia (`super_admin` > `admin` > `operador` > `visualizador`).
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState(false);

  const clearAdminSession = useCallback(() => {
    clearSessionHint('admin');
    setAdmin(null);
    setSessionError(false);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'admin' });
  }, []);

  const refreshAdminInternal = useCallback(
    async (signal?: AbortSignal) => {
      if (!hasSessionHint('admin')) {
        setAdmin(null);
        setSessionError(false);
        setIsLoading(false);
        return;
      }

      const BACKOFF_MS = [1000, 2000, 4000];
      try {
        for (let attempt = 0; ; attempt += 1) {
          try {
            const me = await authService.getAdminMe({ signal });
            if (signal?.aborted) return;
            setSessionError(false);
            if (me.role !== Role.ADMIN && me.role !== Role.SUPER_ADMIN) {
              clearAdminSession();
              return;
            }
            setAdmin(me);
            return;
          } catch (err) {
            // Aborto (reload rápido / desmontagem): não decide nada sobre a sessão.
            if (signal?.aborted) return;

            // Só encerra a sessão com 401/403 confirmado (após tentativa de renovação).
            const parsed = parseApiError(err);
            if (parsed.status === 401 || parsed.status === 403) {
              if (hasSessionHint('admin')) {
                setSessionError(false);
                clearAdminSession();
              }
              return;
            }

            // Erro transitório (429/5xx/rede/timeout): retenta com backoff mantendo a sessão.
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
    [clearAdminSession],
  );

  const refreshAdmin = useCallback(async () => {
    if (hasSessionHint('admin')) {
      setSessionError(false);
      setIsLoading(true);
    }
    await refreshAdminInternal();
  }, [refreshAdminInternal]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshAdminInternal(controller.signal);
    return () => controller.abort();
  }, [refreshAdminInternal]);

  // Sincroniza login/logout do painel entre abas (REC-24).
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== sessionHintKey('admin')) return;
      if (!hasSessionHint('admin')) {
        setAdmin(null);
        setSessionError(false);
        setIsLoading(false);
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'admin' });
        return;
      }
      void refreshAdminInternal();
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [refreshAdminInternal]);

  useEffect(() => {
    const handleExpired = (event: Event) => {
      const custom = event as CustomEvent<{ scope: AuthScope }>;
      if (custom.detail?.scope === 'admin') {
        clearAdminSession();
      }
    };

    window.addEventListener(AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handleExpired);
  }, [clearAdminSession]);

  const loginAdmin = useCallback(async (payload: LoginPayload) => {
    const res = await authService.loginAdmin(payload);
    setSessionHint('admin');
    const authenticated: AuthenticatedUser = {
      id: res.administrador.id,
      nomeCompleto: res.administrador.nomeCompleto,
      email: res.administrador.email,
      role: res.administrador.role,
      adminNivel: res.administrador.nivel,
      permissoes: res.administrador.permissoes,
    };
    setAdmin(authenticated);
    return authenticated;
  }, []);

  const isSuperAdmin = admin?.role === Role.SUPER_ADMIN;

  const hasPermission = useCallback(
    (permission: AdminPermission): boolean => {
      if (!admin) return false;
      if (admin.role === Role.SUPER_ADMIN) return true;
      return Boolean(admin.permissoes?.includes(permission));
    },
    [admin],
  );

  const canManageTargetAdmin = useCallback(
    (target: Administrador): boolean => {
      if (!admin) return false;
      if (target.nivel === AdminLevel.SUPER_ADMIN) return false;
      if (target.id === admin.id) return false;

      const actorRank =
        admin.role === Role.SUPER_ADMIN
          ? ADMIN_LEVEL_RANK[AdminLevel.SUPER_ADMIN]
          : ADMIN_LEVEL_RANK[admin.adminNivel ?? AdminLevel.VISUALIZADOR];

      return actorRank > ADMIN_LEVEL_RANK[target.nivel];
    },
    [admin],
  );

  const logout = useCallback(() => {
    clearAdminSession();
    // Revoga a sessão no servidor (REC-08) e limpa os cookies, sem bloquear a UI.
    void authService.logout('admin');
  }, [clearAdminSession]);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      admin,
      isLoading,
      isAuthenticated: Boolean(admin),
      isSuperAdmin,
      hasPermission,
      canManageTargetAdmin,
      loginAdmin,
      logout,
      refreshAdmin,
      sessionError,
    }),
    [
      admin,
      isLoading,
      isSuperAdmin,
      hasPermission,
      canManageTargetAdmin,
      loginAdmin,
      logout,
      refreshAdmin,
      sessionError,
    ],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

/**
 * Hook de acesso à sessão administrativa isolada.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth deve ser utilizado dentro de AdminAuthProvider.');
  }
  return ctx;
}
