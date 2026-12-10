import {
  ClipboardList,
  Home,
  LogOut,
  MapPin,
  Radar,
  Truck,
  User,
} from 'lucide-react';
import { Suspense } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { PageContentSkeleton } from '@/components/ui/Skeletons';
import { useAuth } from '@/features/auth/AuthContext';
import { Role } from '@/types/api';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
  end?: boolean;
}

const MORADOR_NAV: NavItem[] = [
  { to: '/morador', label: 'Solicitar coleta', icon: Home, end: true },
  { to: '/morador/coletas', label: 'Minhas coletas', icon: ClipboardList },
  { to: '/morador/enderecos', label: 'Endereços', icon: MapPin },
  { to: '/morador/perfil', label: 'Minha conta', icon: User },
];

const CATADOR_NAV: NavItem[] = [
  { to: '/catador', label: 'Radar de coletas', icon: Radar, end: true },
  { to: '/catador/coletas', label: 'Minhas coletas', icon: ClipboardList },
  { to: '/catador/veiculos', label: 'Meus veículos', icon: Truck },
  { to: '/catador/perfil', label: 'Minha conta', icon: User },
];

/**
 * Layout persistente das áreas logadas de Morador e Catador.
 * Oferece barra lateral no desktop e barra inferior ergonômica no mobile,
 * com logo oficial, avatar do usuário e alternância de tema.
 */
export function WorkspaceShell({ role }: { role: typeof Role.USUARIO | typeof Role.CATADOR }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isCatador = role === Role.CATADOR;
  const navItems = isCatador ? CATADOR_NAV : MORADOR_NAV;
  const areaTitle = isCatador ? 'Central do catador' : 'Área do morador';

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      {/* Sidebar fixa no desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-56 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <nav aria-label={areaTitle} className="flex-1 space-y-1 px-2.5 pt-4 pb-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium',
                    'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    isActive
                      ? isCatador
                        ? 'bg-status-active-bg text-teal'
                        : 'bg-status-progress-bg text-emerald'
                      : 'text-muted hover:bg-surface-subtle hover:text-forest',
                  ].join(' ')
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-3">
          <div className="mb-2.5 flex items-center gap-2.5 px-1">
            <UserAvatar name={user?.nomeCompleto} avatarUrl={user?.avatarUrl} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-forest">{user?.nomeCompleto}</p>
              <p className="truncate text-xs text-muted">
                {user?.email || (isCatador ? 'Catador parceiro' : 'Morador')}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            fullWidth
            onClick={handleLogout}
            leftIcon={<LogOut className="h-4 w-4" />}
          >
            Sair
          </Button>
        </div>
      </aside>

      {/* Cabeçalho compacto no mobile */}
      <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border bg-surface/95 px-3.5 backdrop-blur-md lg:hidden">
        <NavLink
          to={isCatador ? '/catador/perfil' : '/morador/perfil'}
          aria-label="Abrir minha conta"
          className="flex min-w-0 items-center gap-2.5 rounded-full pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
        >
          <UserAvatar name={user?.nomeCompleto} avatarUrl={user?.avatarUrl} size="sm" />
          <span className="truncate text-sm font-semibold text-forest">
            {user?.nomeCompleto || (isCatador ? 'Catador parceiro' : 'Morador')}
          </span>
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sair da conta"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-muted hover:bg-surface-subtle hover:text-forest"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 pb-20 lg:pl-56 lg:pb-8">
        <div className="mx-auto max-w-5xl px-3.5 py-4 sm:px-5 lg:px-6 lg:py-5">
          <Suspense fallback={<PageContentSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Bottom Tab Bar ergonômica no mobile */}
      <nav
        aria-label="Menu rápido"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-surface/95 backdrop-blur-md lg:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                [
                  'flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium',
                  'transition-colors duration-200',
                  isActive
                    ? isCatador
                      ? 'text-teal'
                      : 'text-emerald'
                    : 'text-muted',
                ].join(' ')
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
