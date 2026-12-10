import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { Button } from '@/components/ui/Button';

/**
 * Página exibida para rotas inexistentes, preservando navegação segura.
 */
export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 text-center">
      <BrandMark />
      <h1 className="mt-8 font-display text-3xl font-bold text-forest">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-base text-muted">
        O endereço acessado não existe ou foi movido. Volte para a página inicial ou entre na sua conta.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/">
          <Button variant="primary">Voltar ao início</Button>
        </Link>
        <Link to="/entrar">
          <Button variant="outline">Ir para login</Button>
        </Link>
      </div>
    </main>
  );
}
