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
import { ADMIN_TOKEN_KEY, AUTH_EXPIRED_EVENT, type AuthScope } from '@/lib/http';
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
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

/**
 * Provedor de sessão exclusivo do Portal Administrativo (`/admin/*`).
 *
 * Opera com token isolado (`recytech_admin_token`) e expõe verificadores de
 * permissão granular e hierarquia (`super_admin` > `admin` > `operador` > `visualizador`).
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AuthenticatedUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAdminSession = useCallback(() => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdmin(null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'admin' });
  }, []);

  const refreshAdmin = useCallback(async () => {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY);
    if (!token) {
      setAdmin(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await authService.getAdminMe();
      if (me.role !== Role.ADMIN && me.role !== Role.SUPER_ADMIN) {
        clearAdminSession();
        return;
      }
      setAdmin(me);
    } catch {
      clearAdminSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearAdminSession]);

  useEffect(() => {
    void refreshAdmin();
  }, [refreshAdmin]);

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
    localStorage.setItem(ADMIN_TOKEN_KEY, res.access_token);
    const authenticated: AuthenticatedUser = {
      id: res.administrador.id,
      nomeCompleto: res.administrador.nomeCompleto,
      nomeUsuario: res.administrador.email,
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
