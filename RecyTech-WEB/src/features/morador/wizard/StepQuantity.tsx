import { ArrowLeft, ArrowRight, Boxes, Check, ChevronDown, Package, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StepIndicator } from '@/features/morador/wizard/StepIndicator';
import { VOLUME_OPTIONS } from '@/lib/volume';
import { QuantidadeItem, type TipoLixo } from '@/types/api';

const VOLUME_ICONS: Record<QuantidadeItem, typeof ShoppingBag> = {
  [QuantidadeItem.POUCO]: ShoppingBag,
  [QuantidadeItem.MEDIO]: Package,
  [QuantidadeItem.MUITO]: Boxes,
};

interface StepQuantityProps {
  selectedTipos: TipoLixo[];
  defaultVolume: QuantidadeItem | null;
  perMaterialVolume: Record<number, QuantidadeItem>;
  onSelectDefaultVolume: (volume: QuantidadeItem) => void;
  onSelectMaterialVolume: (idTipoLixo: number, volume: QuantidadeItem) => void;
  onBack: () => void;
  onNext: () => void;
}

/**
 * Etapa 3 do fluxo Uber/99: seleção clara e amigável da quantidade estimada,
 * com opção discreta para ajustar individualmente por material.
 */
export function StepQuantity({
  selectedTipos,
  defaultVolume,
  perMaterialVolume,
  onSelectDefaultVolume,
  onSelectMaterialVolume,
  onBack,
  onNext,
}: StepQuantityProps) {
  const [customizeEach, setCustomizeEach] = useState(false);
  const canProceed = selectedTipos.every(
    (tipo) => (perMaterialVolume[tipo.id] ?? defaultVolume) != null,
  );

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
      <StepIndicator
        step={3}
        title="Qual a quantidade aproximada?"
        subtitle="Isso ajuda o catador a saber o espaço necessário no veículo."
        onBack={onBack}
      />

      <div className="grid gap-2.5">
        {VOLUME_OPTIONS.map((option) => {
          const Icon = VOLUME_ICONS[option.value];
          const selected = defaultVolume === option.value;

          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => onSelectDefaultVolume(option.value)}
              className={[
                'flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40 sm:p-4',
                selected
                  ? 'border-2 border-emerald bg-status-progress-bg shadow-sm shadow-emerald/10'
                  : 'border-border bg-surface hover:border-emerald/40 hover:bg-surface-subtle/60',
              ].join(' ')}
            >
              <div className="flex items-start gap-3">
                <div
                  className={[
                    'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    selected
                      ? 'bg-emerald text-white'
                      : 'bg-surface-subtle text-forest',
                  ].join(' ')}
                >
                  <Icon className="h-5 w-5" />
                </div>

                <div>
                  <span className="block font-display text-sm font-bold text-forest sm:text-base">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs font-medium text-emerald tabular-nums sm:text-sm">
                    {option.reference}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{option.description}</span>
                </div>
              </div>

              <span
                aria-hidden="true"
                className={[
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border',
                  selected ? 'border-emerald bg-emerald text-white' : 'border-border bg-surface',
                ].join(' ')}
              >
                {selected && <Check className="h-3 w-3" />}
              </span>
            </button>
          );
        })}
      </div>

      {selectedTipos.length > 1 && (
        <div className="rounded-xl border border-border bg-surface-subtle/40 p-4">
          <button
            type="button"
            onClick={() => setCustomizeEach((prev) => !prev)}
            className="flex w-full items-center justify-between text-sm font-semibold text-forest"
          >
            <span>Personalizar quantidade por material (opcional)</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-200 ${
                customizeEach ? 'rotate-180' : ''
              }`}
            />
          </button>

          {customizeEach && (
            <div className="mt-4 space-y-3 border-t border-border pt-4">
              {selectedTipos.map((tipo) => {
                const value = perMaterialVolume[tipo.id] ?? defaultVolume ?? null;
                return (
                  <div
                    key={tipo.id}
                    className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-2.5">
                      <MaterialIcon name={tipo.nome} size="sm" />
                      <span className="text-sm font-semibold text-forest">{tipo.nome}</span>
                    </div>

                    <SegmentedControl<QuantidadeItem>
                      ariaLabel={`Quantidade de ${tipo.nome}`}
                      size="sm"
                      value={value}
                      onChange={(qty) => onSelectMaterialVolume(tipo.id, qty)}
                      options={VOLUME_OPTIONS.map((opt) => ({
                        value: opt.value,
                        label: opt.shortLabel,
                      }))}
                    />
                  </div>
                );
              })}
            </div>
          )}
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
          Voltar aos materiais
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          rightIcon={<ArrowRight className="h-4 w-4" />}
          onClick={onNext}
          disabled={!canProceed}
          className="w-full sm:w-auto"
        >
          Revisar solicitação
        </Button>
      </div>
    </section>
  );
}
