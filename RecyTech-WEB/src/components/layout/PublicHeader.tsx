import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { useAuth } from '@/features/auth/AuthContext';
import { Role } from '@/types/api';

/**
 * Cabeçalho público da RecyTech.
 * Mantém fundo sólido/translúcido desde y = 0 para garantir contraste e legibilidade
 * imediata do botão "Entrar", da logo oficial e do seletor de tema.
 */
export function PublicHeader() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const workspacePath = user?.role === Role.CATADOR ? '/catador' : '/morador';

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40"
        >
          <BrandMark size="sm" />
        </Link>

        <nav aria-label="Navegação principal" className="hidden items-center gap-7 md:flex">
          <a
            href="#como-funciona"
            className="text-sm font-medium text-muted transition-colors duration-200 hover:text-forest"
          >
            Como funciona
          </a>
          <a
            href="#materiais"
            className="text-sm font-medium text-muted transition-colors duration-200 hover:text-forest"
          >
            Materiais aceitos
          </a>
          <a
            href="#perfis"
            className="text-sm font-medium text-muted transition-colors duration-200 hover:text-forest"
          >
            Para morador e catador
          </a>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggle variant="compact" />

          {user ? (
            <Link to={workspacePath} className="inline-flex items-center gap-2">
              <UserAvatar name={user.nomeCompleto} avatarUrl={user.avatarUrl} size="sm" />
              <Button variant="primary" size="sm">
                Ir para minha área
              </Button>
            </Link>
          ) : (
            <>
              <Link to="/entrar">
                <Button variant="outline" size="sm">
                  Entrar
                </Button>
              </Link>
              <Link to="/cadastro/morador">
                <Button variant="primary" size="sm">
                  Criar conta
                </Button>
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle variant="compact" />
          <button
            type="button"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-forest hover:bg-surface-subtle"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-surface px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-3">
            <a
              href="#como-funciona"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-base font-medium text-ink"
            >
              Como funciona
            </a>
            <a
              href="#materiais"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-base font-medium text-ink"
            >
              Materiais aceitos
            </a>
            <a
              href="#perfis"
              onClick={() => setMobileOpen(false)}
              className="py-1.5 text-base font-medium text-ink"
            >
              Para morador e catador
            </a>
            <div className="mt-2 flex flex-col gap-2 border-t border-border pt-3">
              {user ? (
                <Link to={workspacePath} onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" fullWidth>
                    Ir para minha área
                  </Button>
                </Link>
              ) : (
                <>
                  <Link to="/entrar" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" fullWidth>
                      Entrar
                    </Button>
                  </Link>
                  <Link to="/cadastro/morador" onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" fullWidth>
                      Criar conta de morador
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
