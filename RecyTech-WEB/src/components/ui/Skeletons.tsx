import type { ReactNode } from 'react';
import { Skeleton } from './FeedbackStates';

function SkeletonRegion({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">Carregando...</span>
      {children}
    </div>
  );
}

/**
 * Skeleton estrutural completo do WorkspaceShell (Morador/Catador),
 * usado durante a verificação inicial de sessão ou carregamento de rota raiz.
 */
export function WorkspaceShellSkeleton() {
  return (
    <SkeletonRegion className="min-h-dvh bg-canvas text-ink lg:flex">
      {/* Sidebar fixa no desktop */}
      <aside
        aria-hidden="true"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-56 lg:flex-col lg:border-r lg:border-border lg:bg-surface"
      >
        <div className="flex-1 space-y-2 px-2.5 pt-4 pb-2.5">
          <Skeleton className="h-9 w-full rounded-xl" />
          <Skeleton className="h-9 w-full rounded-xl" />
          <Skeleton className="h-9 w-full rounded-xl" />
          <Skeleton className="h-9 w-full rounded-xl" />
        </div>
        <div className="border-t border-border p-3">
          <div className="mb-2.5 flex items-center gap-2.5 px-1">
            <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-3 w-16 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-8 w-full rounded-xl" />
        </div>
      </aside>

      {/* Conteúdo principal */}
      <div className="flex min-h-dvh flex-1 flex-col lg:pl-56">
        <header
          aria-hidden="true"
          className="flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:hidden"
        >
          <Skeleton className="h-6 w-28 rounded-lg" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-2">
            <Skeleton className="h-7 w-52 rounded-lg" />
            <Skeleton className="h-4 w-80 max-w-full rounded-md" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-36 w-full rounded-2xl" />
          </div>
        </main>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Skeleton estrutural completo do AdminShell, mantendo a barra lateral escura
 * e o grid executivo enquanto a sessão administrativa é validada.
 */
export function AdminShellSkeleton() {
  return (
    <SkeletonRegion className="min-h-dvh bg-canvas text-ink lg:flex">
      <aside
        aria-hidden="true"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col lg:bg-brand-deep lg:text-white"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-5">
          <div className="h-8 w-8 rounded-lg bg-white/10" />
          <div className="h-5 w-32 rounded-md bg-white/15" />
        </div>
        <div className="flex-1 space-y-2 px-3 py-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-9 w-full rounded-xl bg-white/10" />
          ))}
        </div>
        <div className="border-t border-white/10 p-4">
          <div className="h-10 w-full rounded-xl bg-white/10" />
        </div>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col lg:pl-64">
        <header
          aria-hidden="true"
          className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:px-6"
        >
          <Skeleton className="h-5 w-40 rounded-md" />
          <Skeleton className="h-8 w-28 rounded-xl" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="space-y-2">
            <Skeleton className="h-7 w-56 rounded-lg" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
          <Skeleton className="h-64 w-full rounded-2xl" />
        </main>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Fallback leve para transição de rotas lazy (`Suspense`) dentro de um shell já montado.
 */
export function PageContentSkeleton() {
  return (
    <SkeletonRegion className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52 rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <Skeleton className="h-48 w-full rounded-2xl" />
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel aos cards de pedido/coleta (Morador, Radar do Catador e Coleta Ativa).
 */
export function PedidoCardSkeleton({
  count = 3,
  variant = 'morador',
}: {
  count?: number;
  variant?: 'morador' | 'catador-radar' | 'catador-active';
}) {
  return (
    <SkeletonRegion className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-border bg-surface p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-5 w-36 rounded-lg" />
              <div className="flex items-center gap-2">
                <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                <Skeleton className="h-4 w-48 max-w-full rounded-md" />
              </div>
            </div>

            {variant === 'catador-radar' ? (
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-20 rounded-xl" />
                <Skeleton className="h-8 w-28 rounded-xl" />
              </div>
            ) : (
              <Skeleton className="h-6 w-24 rounded-full" />
            )}
          </div>

          <Skeleton className="mt-3 h-4 w-3/4 rounded-md" />

          {variant === 'catador-active' && (
            <div className="mt-4 space-y-3 border-t border-border pt-3">
              <Skeleton className="h-2.5 w-full rounded-full" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-9 w-32 rounded-xl" />
                <Skeleton className="h-9 w-36 rounded-xl" />
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <Skeleton className="h-6 w-24 rounded-lg" />
            <Skeleton className="h-6 w-28 rounded-lg" />
            <Skeleton className="h-6 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel aos cards de endereço (modo completo na página de endereços e modo compacto no wizard).
 */
export function AddressCardSkeleton({
  count = 4,
  compact = false,
}: {
  count?: number;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <SkeletonRegion className="space-y-2">
        <Skeleton className="h-4 w-36 rounded-md" />
        <div className="grid gap-2 sm:grid-cols-2">
          {Array.from({ length: count }).map((_, idx) => (
            <div
              key={idx}
              className="flex items-start justify-between gap-2 rounded-xl border border-border bg-surface p-3"
            >
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-16 rounded-md" />
                <Skeleton className="h-4 w-3/4 rounded-md" />
                <Skeleton className="h-3 w-1/2 rounded-md" />
              </div>
              <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
            </div>
          ))}
        </div>
      </SkeletonRegion>
    );
  }

  return (
    <SkeletonRegion className="grid gap-3 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-4"
        >
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-16 rounded-md" />
                <Skeleton className="h-4 w-3/4 rounded-md" />
              </div>
              <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
            </div>
            <Skeleton className="mt-2.5 h-4 w-2/3 rounded-md" />
            <Skeleton className="mt-1.5 h-3 w-28 rounded-md" />
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-border pt-2.5">
            <Skeleton className="h-8 w-20 rounded-xl" />
            <Skeleton className="h-8 w-20 rounded-xl" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel aos cards de veículos do catador.
 */
export function VehicleCardSkeleton({ count = 2 }: { count?: number }) {
  return (
    <SkeletonRegion className="grid gap-4 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
        >
          <div className="space-y-2.5">
            <Skeleton className="h-5 w-44 rounded-lg" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-24 rounded-lg" />
              <Skeleton className="h-6 w-20 rounded-lg" />
            </div>
            <Skeleton className="h-4 w-48 rounded-md" />
          </div>
          <div className="mt-4 flex items-center gap-2 border-t border-border pt-3">
            <Skeleton className="h-8 w-20 rounded-xl" />
            <Skeleton className="h-8 w-20 rounded-xl" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel ao grid de seleção de materiais recicláveis (etapa 2 do wizard).
 */
export function MaterialGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonRegion className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between rounded-xl border border-border bg-surface p-3"
        >
          <div className="flex w-full items-start justify-between gap-2.5">
            <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
            <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
          </div>
          <div className="mt-3 space-y-1.5">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-3 w-full rounded-md" />
            <Skeleton className="h-3 w-4/5 rounded-md" />
          </div>
        </div>
      ))}
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel às páginas de perfil/conta (Morador, Catador e Admin).
 */
export function ProfilePageSkeleton({
  variant = 'workspace',
}: {
  variant?: 'workspace' | 'admin';
}) {
  return (
    <SkeletonRegion className="space-y-4">
      <div className="space-y-1.5">
        <Skeleton className="h-7 w-44 rounded-lg" />
        <Skeleton className="h-4 w-72 max-w-full rounded-md" />
      </div>

      {variant === 'workspace' && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center gap-4">
            <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-36 rounded-md" />
              <Skeleton className="h-3.5 w-48 rounded-md" />
            </div>
          </div>
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      )}

      <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
        <Skeleton className="h-5 w-40 rounded-md" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
        <div className="flex justify-end pt-1">
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>

      {variant === 'workspace' && (
        <div className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <Skeleton className="h-5 w-44 rounded-md" />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-28 rounded-md" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
        </div>
      )}
    </SkeletonRegion>
  );
}

const TABLE_CELL_WIDTHS = ['w-14', 'w-28', 'w-36', 'w-24', 'w-32', 'w-20'];

/**
 * Skeleton fiel às tabelas administrativas com cabeçalho e colunas de largura variada.
 */
export function AdminTableSkeleton({
  columns,
  rows = 6,
}: {
  columns: number;
  rows?: number;
}) {
  return (
    <SkeletonRegion className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm" aria-hidden="true">
          <thead className="border-b border-border bg-surface-subtle/60">
            <tr>
              {Array.from({ length: columns }).map((_, colIdx) => (
                <th key={colIdx} className="px-4 py-3">
                  <Skeleton
                    className={`h-3.5 rounded-md ${
                      colIdx === 0
                        ? 'w-8'
                        : colIdx === columns - 1
                          ? 'ml-auto w-16'
                          : 'w-20'
                    }`}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {Array.from({ length: rows }).map((_, rowIdx) => (
              <tr key={rowIdx}>
                {Array.from({ length: columns }).map((_, colIdx) => {
                  const widthClass =
                    colIdx === 0
                      ? 'w-10'
                      : TABLE_CELL_WIDTHS[(rowIdx + colIdx) % TABLE_CELL_WIDTHS.length];
                  return (
                    <td key={colIdx} className="px-4 py-3.5">
                      {colIdx === columns - 1 ? (
                        <div className="flex justify-end gap-1.5">
                          <Skeleton className="h-7 w-16 rounded-lg" />
                          <Skeleton className="h-7 w-7 rounded-lg" />
                        </div>
                      ) : (
                        <Skeleton className={`h-4 rounded-md ${widthClass}`} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SkeletonRegion>
  );
}

const STATUS_BAR_WIDTHS = ['w-4/5', 'w-3/5', 'w-2/5', 'w-1/3', 'w-11/12', 'w-1/4'];

/**
 * Skeleton fiel ao Dashboard Administrativo (KPIs + distribuição por status + últimos pedidos).
 */
export function AdminDashboardSkeleton() {
  return (
    <SkeletonRegion className="space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-8 w-64 rounded-lg" />
        <Skeleton className="h-4 w-96 max-w-full rounded-md" />
      </div>

      {/* KPIs */}
      <div className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="bg-surface p-5 space-y-2.5">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-8 w-16 rounded-lg" />
            <Skeleton className="h-3.5 w-24 rounded-md" />
          </div>
        ))}
      </div>

      {/* Distribuição por status */}
      <div className="rounded-2xl border border-border bg-surface p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-56 rounded-md" />
          <Skeleton className="h-4 w-28 rounded-md" />
        </div>
        <div className="space-y-3.5">
          {STATUS_BAR_WIDTHS.map((barWidth, idx) => (
            <div key={idx} className="grid items-center gap-3 sm:grid-cols-12">
              <Skeleton className="h-4 w-28 rounded-md sm:col-span-3" />
              <div className="h-2.5 overflow-hidden rounded-full bg-surface-subtle sm:col-span-8">
                <Skeleton className={`h-full rounded-full ${barWidth}`} />
              </div>
              <Skeleton className="ml-auto h-4 w-8 rounded-md sm:col-span-1" />
            </div>
          ))}
        </div>
      </div>

      {/* Últimos pedidos */}
      <div className="space-y-3">
        <Skeleton className="h-5 w-44 rounded-md" />
        <AdminTableSkeleton columns={5} rows={5} />
      </div>
    </SkeletonRegion>
  );
}

/**
 * Skeleton fiel aos modais de detalhe administrativo (Moradores, Catadores e Coletas).
 */
export function DetailDialogSkeleton() {
  return (
    <SkeletonRegion className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-4 w-36 rounded-md" />
          </div>
        ))}
      </div>
      <div className="border-t border-border pt-3 space-y-2">
        <Skeleton className="h-3.5 w-28 rounded-md" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    </SkeletonRegion>
  );
}
