import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { AdminShellSkeleton, WorkspaceShellSkeleton } from '@/components/ui/Skeletons';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { useAuth } from '@/features/auth/AuthContext';
import { Role, type AdminPermission } from '@/types/api';

/**
 * Protege rotas operacionais garantindo que apenas o papel autorizado (`usuario` ou `catador`)
 * acesse seu respectivo workspace, redirecionando acessos cruzados com segurança.
 */
export function RoleGuard({ allowedRoles }: { allowedRoles: Role[] }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <WorkspaceShellSkeleton />;
  }

  if (!user) {
    const defaultPerfil = allowedRoles.includes(Role.CATADOR) ? 'catador' : 'morador';
    return <Navigate to={`/entrar?perfil=${defaultPerfil}`} state={{ from: location }} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const fallback = user.role === Role.CATADOR ? '/catador' : '/morador';
    return <Navigate to={fallback} replace />;
  }

  return <Outlet />;
}

/**
 * Protege o Portal Administrativo (`/admin/*`), exigindo sessão administrativa válida
 * e redirecionando usuários não autenticados para `/admin/login`.
 */
export function AdminGuard() {
  const { admin, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return <AdminShellSkeleton />;
  }

  if (!admin) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/**
 * Restringe uma sub-rota administrativa a quem possui a permissão granular exigida.
 */
export function AdminPermissionGuard({
  permission,
  children,
}: {
  permission: AdminPermission;
  children: React.ReactNode;
}) {
  const { hasPermission } = useAdminAuth();

  if (!hasPermission(permission)) {
    return <Navigate to="/admin/conta" replace />;
  }

  return <>{children}</>;
}
