import {
  ChevronRight,
  ClipboardList,
  Home,
  MapPin,
  Radar,
  Truck,
} from 'lucide-react';
import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { PageContentSkeleton } from '@/components/ui/Skeletons';
import { useAuth } from '@/features/auth/AuthContext';
import { Role } from '@/types/api';

interface NavItem {
  to: string;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
  end?: boolean;
}

const MORADOR_NAV: NavItem[] = [
  { to: '/morador', label: 'Solicitar coleta', mobileLabel: 'Coletar', icon: Home, end: true },
  { to: '/morador/coletas', label: 'Minhas coletas', mobileLabel: 'Coletas', icon: ClipboardList },
  { to: '/morador/enderecos', label: 'Endereços', mobileLabel: 'Endereços', icon: MapPin },
];

const CATADOR_NAV: NavItem[] = [
  { to: '/catador', label: 'Radar de coletas', mobileLabel: 'Radar', icon: Radar, end: true },
  { to: '/catador/coletas', label: 'Minhas coletas', mobileLabel: 'Coletas', icon: ClipboardList },
  { to: '/catador/veiculos', label: 'Meus veículos', mobileLabel: 'Veículos', icon: Truck },
];

function getFirstName(fullName?: string | null, fallback = 'Conta'): string {
  const trimmed = fullName?.trim();
  if (!trimmed) return fallback;
  return trimmed.split(/\s+/)[0] || fallback;
}

/**
 * Layout persistente das áreas logadas de Morador e Catador.
 * Oferece barra lateral no desktop e barra inferior ergonômica no mobile,
 * com acesso direto à conta pela foto/nome do usuário.
 */
export function WorkspaceShell({ role }: { role: typeof Role.USUARIO | typeof Role.CATADOR }) {
  const { user } = useAuth();

  const isCatador = role === Role.CATADOR;
  const navItems = isCatador ? CATADOR_NAV : MORADOR_NAV;
  const areaTitle = isCatador ? 'Central do catador' : 'Área do morador';
  const perfilPath = isCatador ? '/catador/perfil' : '/morador/perfil';
  const firstName = getFirstName(user?.nomeCompleto, isCatador ? 'Catador' : 'Morador');

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      {/* Sidebar fixa no desktop */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-60 lg:flex-col lg:border-r lg:border-border lg:bg-surface">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <BrandMark size="sm" />
          <span
            className={[
              'rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide',
              isCatador
                ? 'bg-status-active-bg text-teal'
                : 'bg-status-progress-bg text-emerald',
            ].join(' ')}
          >
            {isCatador ? 'Catador' : 'Morador'}
          </span>
        </div>

        <nav aria-label={areaTitle} className="flex-1 space-y-1.5 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  [
                    'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
                    isActive
                      ? isCatador
                        ? 'bg-teal font-semibold text-white shadow-sm shadow-teal/25'
                        : 'bg-emerald font-semibold text-white shadow-sm shadow-emerald/25'
                      : isCatador
                        ? 'font-medium text-ink/80 hover:bg-teal/10 hover:text-teal'
                        : 'font-medium text-ink/80 hover:bg-emerald/10 hover:text-emerald',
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
          <NavLink
            to={perfilPath}
            aria-label="Abrir minha conta"
            className={({ isActive }) =>
              [
                'flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 transition-all duration-200',
                isActive
                  ? isCatador
                    ? 'border-teal bg-status-active-bg/80 shadow-xs'
                    : 'border-emerald bg-status-progress-bg/80 shadow-xs'
                  : 'border-border bg-surface-subtle/50 hover:border-emerald/40 hover:bg-surface-subtle',
              ].join(' ')
            }
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar name={user?.nomeCompleto} avatarUrl={user?.avatarUrl} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-forest">{firstName}</p>
                <p className="truncate text-xs text-muted">Minha conta</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
          </NavLink>
        </div>
      </aside>

      {/* Cabeçalho compacto no mobile (sem botão de sair) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/95 px-4 backdrop-blur-md lg:hidden">
        <NavLink
          to={perfilPath}
          aria-label="Abrir minha conta"
          className="flex min-w-0 items-center gap-2.5 rounded-full py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
        >
          <UserAvatar name={user?.nomeCompleto} avatarUrl={user?.avatarUrl} size="sm" />
          <span className="truncate text-sm font-bold text-forest">Olá, {firstName}</span>
        </NavLink>

        <span
          className={[
            'rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide',
            isCatador
              ? 'bg-status-active-bg text-teal'
              : 'bg-status-progress-bg text-emerald',
          ].join(' ')}
        >
          {isCatador ? 'Catador' : 'Morador'}
        </span>
      </header>

      {/* Conteúdo principal */}
      <main className="flex-1 pb-24 lg:pl-60 lg:pb-8">
        <div className="mx-auto max-w-5xl px-3.5 py-4 sm:px-5 lg:px-6 lg:py-6">
          <Suspense fallback={<PageContentSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Bottom Tab Bar ergonômica no mobile */}
      <nav
        aria-label="Menu rápido"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-surface/95 px-1.5 py-1 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur-md lg:hidden"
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
                  'flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-200',
                  isActive
                    ? isCatador
                      ? 'font-bold text-teal'
                      : 'font-bold text-emerald'
                    : 'font-medium text-muted hover:text-forest',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={[
                      'inline-flex h-7 items-center justify-center rounded-full px-3.5 transition-all duration-200',
                      isActive
                        ? isCatador
                          ? 'bg-teal text-white shadow-xs shadow-teal/30'
                          : 'bg-emerald text-white shadow-xs shadow-emerald/30'
                        : 'bg-transparent',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </span>
                  <span className="max-w-full truncate">{item.mobileLabel}</span>
                </>
              )}
            </NavLink>
          );
        })}

        <NavLink
          to={perfilPath}
          aria-label="Minha conta"
          className={({ isActive }) =>
            [
              'flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] transition-all duration-200',
              isActive
                ? isCatador
                  ? 'font-bold text-teal'
                  : 'font-bold text-emerald'
                : 'font-medium text-muted hover:text-forest',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={[
                  'inline-flex h-7 items-center justify-center rounded-full px-2.5 transition-all duration-200',
                  isActive
                    ? isCatador
                      ? 'bg-teal/15 ring-2 ring-teal'
                      : 'bg-emerald/15 ring-2 ring-emerald'
                    : '',
                ].join(' ')}
              >
                <UserAvatar
                  name={user?.nomeCompleto}
                  avatarUrl={user?.avatarUrl}
                  size="sm"
                  className="h-6 w-6 text-[10px]"
                />
              </span>
              <span className="max-w-full truncate">{firstName}</span>
            </>
          )}
        </NavLink>
      </nav>
    </div>
  );
}
