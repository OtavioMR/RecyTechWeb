import { ArrowLeft, CheckCircle2, MapPin, Package, Star } from 'lucide-react';
import { InteractiveMap } from '@/components/shared/InteractiveMap';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import { StepIndicator } from '@/features/morador/wizard/StepIndicator';
import { getVolumeMeta, hasUniformVolume } from '@/lib/volume';
import type { EnderecoUsuario, QuantidadeItem, TipoLixo } from '@/types/api';

interface StepReviewProps {
  endereco: EnderecoUsuario;
  mapCenter: [number, number];
  selectedTipos: TipoLixo[];
  defaultVolume: QuantidadeItem;
  perMaterialVolume: Record<number, QuantidadeItem>;
  observacao: string;
  onChangeObservacao: (value: string) => void;
  isSubmitting: boolean;
  submitError?: string | null;
  onEditLocation: () => void;
  onEditMaterials: () => void;
  onBack: () => void;
  onConfirm: () => void;
}

/**
 * Etapa 4 do fluxo Uber/99: mapa no topo (mobile) ou à esquerda (desktop),
 * informações organizadas com respiro e botões de ação bem destacados.
 */
export function StepReview({
  endereco,
  mapCenter,
  selectedTipos,
  defaultVolume,
  perMaterialVolume,
  observacao,
  onChangeObservacao,
  isSubmitting,
  submitError,
  onEditLocation,
  onEditMaterials,
  onBack,
  onConfirm,
}: StepReviewProps) {
  const itemVolumes = selectedTipos.map((t) => perMaterialVolume[t.id] ?? defaultVolume);
  const uniformVolume = hasUniformVolume(itemVolumes);

  return (
    <section className="space-y-5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6">
      <StepIndicator
        step={4}
        title="Confira e confirme sua coleta"
        subtitle="Revise os dados antes de enviar para os catadores próximos."
        onBack={onBack}
      />

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-5">
          <InteractiveMap
            center={mapCenter}
            zoom={16}
            markerPosition={mapCenter}
            pulseMarker={false}
            heightClass="h-52 sm:h-60 lg:h-full lg:min-h-[300px]"
          />
        </div>

        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface-subtle/50 p-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald/15 text-emerald">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-emerald">
                    Local de retirada
                  </span>
                  {endereco.favorito && (
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  )}
                </div>
                <p className="mt-1 font-display text-sm font-bold text-forest sm:text-base">
                  {endereco.apelido ? `${endereco.apelido} — ` : ''}
                  {endereco.logradouro}, {endereco.numero}
                  {endereco.complemento ? ` (${endereco.complemento})` : ''}
                </p>
                <p className="mt-0.5 text-xs text-muted sm:text-sm">
                  {endereco.bairro} • {endereco.cidade}/{endereco.estado} • CEP {endereco.cep}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onEditLocation}
              className="shrink-0 rounded-lg bg-emerald/10 px-3 py-1.5 text-xs font-semibold text-emerald transition-colors hover:bg-emerald/20"
            >
              Alterar
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-surface-subtle/50 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal/15 text-teal">
                  <Package className="h-4 w-4" />
                </span>
                <div>
                  <span className="block text-xs font-bold uppercase tracking-wide text-teal">
                    Materiais e quantidade
                  </span>
                  {uniformVolume && selectedTipos.length > 0 && (
                    <span className="block text-xs font-medium text-muted">
                      {getVolumeMeta(itemVolumes[0]).label}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onEditMaterials}
                className="rounded-lg bg-emerald/10 px-3 py-1.5 text-xs font-semibold text-emerald transition-colors hover:bg-emerald/20"
              >
                Alterar
              </button>
            </div>

            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {selectedTipos.map((tipo) => {
                const qty = perMaterialVolume[tipo.id] ?? defaultVolume;
                const meta = getVolumeMeta(qty);
                return (
                  <div
                    key={tipo.id}
                    className="flex items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2.5 shadow-2xs"
                  >
                    <MaterialIcon name={tipo.nome} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-forest">{tipo.nome}</p>
                      {!uniformVolume && (
                        <p className="truncate text-xs text-muted">{meta.label}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <Textarea
            label="Instruções para o catador (opcional)"
            placeholder="Ex.: Sacolas separadas na portaria do bloco B, tocar interfone 42."
            rows={2}
            maxLength={300}
            value={observacao}
            onChange={(e) => onChangeObservacao(e.target.value)}
            hint={`${observacao.length}/300 caracteres`}
          />
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-status-cancel-fg/30 bg-status-cancel-bg px-4 py-3 text-sm font-medium text-status-cancel-fg"
        >
          {submitError}
        </div>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          size="lg"
          leftIcon={<ArrowLeft className="h-4 w-4" />}
          onClick={onBack}
          disabled={isSubmitting}
          className="w-full sm:w-auto"
        >
          Voltar à quantidade
        </Button>
        <Button
          type="button"
          variant="primary"
          size="lg"
          isLoading={isSubmitting}
          leftIcon={<CheckCircle2 className="h-4 w-4" />}
          onClick={onConfirm}
          className="w-full sm:w-auto"
        >
          Confirmar e chamar catador
        </Button>
      </div>
    </section>
  );
}
