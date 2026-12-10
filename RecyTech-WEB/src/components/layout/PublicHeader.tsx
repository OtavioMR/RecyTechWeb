import { Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/features/auth/AuthContext';
import { Role } from '@/types/api';

/**
 * Cabeçalho público da landing page.
 * Permanece transparente sobre o topo do herói e ganha superfície sólida com divisor
 * de 1px ao rolar a página.
 */
export function PublicHeader() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 16);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const workspacePath = user?.role === Role.CATADOR ? '/catador' : '/morador';

  return (
    <header
      className={[
        'fixed inset-x-0 top-0 z-40 transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
        scrolled || mobileOpen
          ? 'border-b border-border bg-surface/95 backdrop-blur-md'
          : 'border-b border-transparent bg-transparent',
      ].join(' ')}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40 rounded-lg">
          <BrandMark />
        </Link>

        <nav aria-label="Navegação principal" className="hidden items-center gap-8 md:flex">
          <a
            href="#como-funciona"
            className="text-sm font-medium text-forest/85 transition-colors duration-200 hover:text-forest"
          >
            Como funciona
          </a>
          <a
            href="#materiais"
            className="text-sm font-medium text-forest/85 transition-colors duration-200 hover:text-forest"
          >
            Materiais aceitos
          </a>
          <a
            href="#perfis"
            className="text-sm font-medium text-forest/85 transition-colors duration-200 hover:text-forest"
          >
            Para catadores
          </a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Link to={workspacePath}>
              <Button variant="primary" size="sm">
                Ir para minha área
              </Button>
            </Link>
          ) : (
            <>
              <Link
                to="/entrar"
                className="px-3 py-2 text-sm font-medium text-forest transition-colors duration-200 hover:text-emerald"
              >
                Entrar
              </Link>
              <Link to="/cadastro/morador">
                <Button variant="primary" size="sm">
                  Solicitar coleta
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-forest hover:bg-surface-subtle md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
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
              Para catadores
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
                      Solicitar coleta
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
