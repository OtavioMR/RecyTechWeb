import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/FeedbackStates';
import { MaterialGridSkeleton } from '@/components/ui/Skeletons';
import { StepIndicator } from '@/features/morador/wizard/StepIndicator';
import type { TipoLixo } from '@/types/api';

interface StepMaterialsProps {
  tipos: TipoLixo[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  selectedIds: number[];
  onToggle: (id: number) => void;
  onBack: () => void;
  onNext: () => void;
}

/**
 * Etapa 2 do fluxo Uber/99: seleção visual e tátil dos materiais separados.
 */
export function StepMaterials({
  tipos,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  selectedIds,
  onToggle,
  onBack,
  onNext,
}: StepMaterialsProps) {
  const selectedSet = new Set(selectedIds);
  const count = selectedIds.length;

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
      <StepIndicator
        step={2}
        title="O que você vai descartar?"
        subtitle="Toque nos materiais recicláveis que já estão separados para coleta."
        onBack={onBack}
      />

      {isLoading ? (
        <MaterialGridSkeleton count={6} />
      ) : isError ? (
        <ErrorState
          message={errorMessage ?? 'Não foi possível carregar os materiais.'}
          onRetry={onRetry}
        />
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {tipos.map((tipo) => {
            const selected = selectedSet.has(tipo.id);
            return (
              <button
                key={tipo.id}
                type="button"
                aria-pressed={selected}
                onClick={() => onToggle(tipo.id)}
                className={[
                  'flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40',
                  selected
                    ? 'border-2 border-emerald bg-status-progress-bg shadow-sm shadow-emerald/10'
                    : 'border-border bg-surface hover:border-emerald/40 hover:bg-surface-subtle/60',
                ].join(' ')}
              >
                <div className="flex w-full items-start justify-between gap-2.5">
                  <MaterialIcon name={tipo.nome} size="sm" />
                  <span
                    aria-hidden="true"
                    className={[
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
                      selected
                        ? 'border-emerald bg-emerald text-white'
                        : 'border-border bg-surface',
                    ].join(' ')}
                  >
                    {selected && <Check className="h-3 w-3" />}
                  </span>
                </div>

                <div className="mt-2.5">
                  <span className="block font-display text-sm font-bold text-forest">
                    {tipo.nome}
                  </span>
                  {tipo.descricao && (
                    <span className="mt-0.5 block text-xs leading-snug text-muted">
                      {tipo.descricao}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="lg"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBack}
          className="w-full sm:w-auto"
        >
          Voltar para o endereço
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          disabled={count === 0}
          rightIcon={<ArrowRight className="h-4 w-4" />}
          onClick={onNext}
          className="w-full sm:w-auto"
        >
          {count === 0
            ? 'Selecione ao menos 1 material'
            : `Avançar (${count} ${count === 1 ? 'selecionado' : 'selecionados'})`}
        </Button>
      </div>
    </section>
  );
}
