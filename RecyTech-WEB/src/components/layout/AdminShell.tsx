import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Recycle,
  RefreshCw,
  Shield,
  Truck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { PageContentSkeleton } from '@/components/ui/Skeletons';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/features/admin/admin.service';
import { API_BASE_URL } from '@/lib/http';
import { AdminLevel, AdminPermission, Role } from '@/types/api';

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: AdminPermission;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    to: '/admin/dashboard',
    label: 'Visão geral',
    icon: LayoutDashboard,
    permission: AdminPermission.DASHBOARD_VER,
  },
  {
    to: '/admin/coletas',
    label: 'Coletas',
    icon: ClipboardList,
    permission: AdminPermission.PEDIDOS_VER,
  },
  {
    to: '/admin/moradores',
    label: 'Moradores',
    icon: Users,
    permission: AdminPermission.USUARIOS_VER,
  },
  {
    to: '/admin/catadores',
    label: 'Catadores',
    icon: Truck,
    permission: AdminPermission.CATADORES_VER,
  },
  {
    to: '/admin/tipos-lixo',
    label: 'Tipos de lixo',
    icon: Recycle,
    permission: AdminPermission.TIPOS_LIXO_VER,
  },
  {
    to: '/admin/equipe',
    label: 'Equipe admin',
    icon: Shield,
    permission: AdminPermission.ADMINS_VER,
  },
  {
    to: '/admin/conta',
    label: 'Minha conta',
    icon: UserCog,
  },
];

const LEVEL_LABELS: Record<AdminLevel, string> = {
  [AdminLevel.SUPER_ADMIN]: 'Super Admin',
  [AdminLevel.ADMIN]: 'Administrador',
  [AdminLevel.OPERADOR]: 'Operador',
  [AdminLevel.VISUALIZADOR]: 'Visualizador',
};

/**
 * Shell administrativo separado com barra lateral escura (`#093326`),
 * menu filtrado dinamicamente pelas permissões do token e indicador de saúde da API.
 */
export function AdminShell() {
  const { admin, hasPermission, logout } = useAdminAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);

  const healthQuery = useQuery({
    queryKey: ['admin', 'health'],
    queryFn: adminService.getHealth,
    staleTime: 30_000,
    retry: false,
  });

  const visibleItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  const handleRefreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['admin'] });
  };

  const levelLabel =
    admin?.role === Role.SUPER_ADMIN
      ? 'Super Admin'
      : LEVEL_LABELS[admin?.adminNivel ?? AdminLevel.VISUALIZADOR];

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:bg-brand-deep lg:text-white">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <BrandMark size="sm" tone="light" subtitle="Administração" />
        </div>

        <nav aria-label="Menu administrativo" className="flex-1 space-y-1 p-3">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
                    'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'text-white/75 hover:bg-white/10 hover:text-white',
                  ].join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 px-1">
            <p className="truncate text-sm font-semibold text-white">{admin?.nomeCompleto}</p>
            <p className="truncate text-xs text-white/70">{levelLabel}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            fullWidth
            onClick={handleLogout}
            className="border border-white/15 text-white hover:bg-white/10"
            leftIcon={<LogOut className="h-4 w-4" />}
          >
            Encerrar sessão
          </Button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-forest hover:bg-surface-subtle lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="font-display text-base font-bold text-forest">
              RecyTech Governança
            </span>
            {healthQuery.data && (
              <span
                className={[
                  'hidden items-center rounded-md px-2 py-0.5 text-xs font-medium sm:inline-flex',
                  healthQuery.data.database === 'connected'
                    ? 'bg-status-done-bg text-status-done-fg'
                    : 'bg-status-cancel-bg text-status-cancel-fg',
                ].join(' ')}
              >
                API {healthQuery.data.database === 'connected' ? 'online' : 'instável'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`${API_BASE_URL}/api`}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex"
            >
              <Button
                variant="outline"
                size="sm"
                rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
              >
                Swagger API
              </Button>
            </a>
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshAll}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Atualizar
            </Button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-border bg-brand-deep px-4 py-4 text-white lg:hidden">
            <nav className="flex flex-col gap-1">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      [
                        'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
                        isActive ? 'bg-white/15 text-white' : 'text-white/80 hover:bg-white/10',
                      ].join(' ')
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 flex items-center gap-3 rounded-xl border border-white/15 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-white/10"
              >
                <LogOut className="h-4 w-4" />
                <span>Encerrar sessão</span>
              </button>
            </nav>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <Suspense fallback={<PageContentSkeleton />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>
    </div>
  );
}
