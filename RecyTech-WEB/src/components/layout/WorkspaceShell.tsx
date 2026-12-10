import {
  ClipboardList,
  Home,
  LogOut,
  MapPin,
  Radar,
  Truck,
  User,
} from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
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
 * Utiliza `<Outlet />` para evitar remontagem de navegação e oferece
 * barra lateral no desktop + barra inferior ergonômica no mobile.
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
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex h-16 items-center border-b border-border px-5">
          <BrandMark subtitle={areaTitle} />
        </div>

        <nav aria-label={areaTitle} className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium',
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

        <div className="border-t border-border p-4">
          <div className="mb-3 px-1">
            <p className="truncate text-sm font-semibold text-forest">{user?.nomeCompleto}</p>
            <p className="truncate text-sm text-muted">@{user?.nomeUsuario}</p>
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
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <BrandMark subtitle={areaTitle} />
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sair da conta"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-muted hover:bg-surface-subtle hover:text-forest"
        >
          <LogOut className="h-4 w-4" />
          <span>Sair</span>
        </button>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 pb-24 lg:pl-64 lg:pb-10">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Outlet />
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
              <span className="truncate max-w-full">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
