import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { InteractiveMap } from '@/components/shared/InteractiveMap';
import { Button } from '@/components/ui/Button';
import { ErrorState, Skeleton } from '@/components/ui/FeedbackStates';
import { StepIndicator } from '@/features/morador/wizard/StepIndicator';
import { searchPlaces, type PlaceSuggestion } from '@/lib/geocoding';
import type { EnderecoUsuario } from '@/types/api';

export interface QuickLocationDraft {
  lat: number;
  lng: number;
  source: 'gps' | 'ip' | 'map' | 'search';
  label: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  apelido?: string;
  resolving?: boolean;
}

interface StepLocationProps {
  enderecos: EnderecoUsuario[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry: () => void;
  selectedEnderecoId: string;
  onSelectEndereco: (endereco: EnderecoUsuario) => void;
  quickLocation: QuickLocationDraft | null;
  onUpdateQuickLocationField: (field: 'numero' | 'complemento', value: string) => void;
  onEditQuickLocationDetails: () => void;
  locationError: string | null;
  onDismissLocationError?: () => void;
  mapCenter: [number, number];
  mapZoom?: number;
  markerPosition: [number, number] | null;
  markerLabel?: string;
  isLocating: boolean;
  isSavingQuickLocation: boolean;
  onLocateGps: () => void;
  onPinMove?: (lat: number, lng: number) => void;
  onSelectSearchPlace?: (place: PlaceSuggestion) => void;
  onOpenCreateAddress: () => void;
  isEditingFromReview?: boolean;
  onCancelEditReview?: () => void;
  onConfirmLocation: () => Promise<'ok' | 'missing_numero' | 'blocked'>;
}

/**
 * Etapa 1 do fluxo de solicitação de coleta (estilo Uber/99):
 * - Mapa no topo com busca integrada e botão discreto de GPS;
 * - Card único e limpo de "Local da retirada" logo abaixo, com atalhos em chips.
 */
export function StepLocation({
  enderecos,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  selectedEnderecoId,
  onSelectEndereco,
  quickLocation,
  onUpdateQuickLocationField,
  onEditQuickLocationDetails,
  locationError,
  onDismissLocationError,
  mapCenter,
  mapZoom = 15,
  markerPosition,
  markerLabel,
  isLocating,
  isSavingQuickLocation,
  onLocateGps,
  onPinMove,
  onSelectSearchPlace,
  onOpenCreateAddress,
  isEditingFromReview = false,
  onCancelEditReview,
  onConfirmLocation,
}: StepLocationProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const numeroInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = window.setTimeout(() => {
      void searchPlaces(trimmed)
        .then((items) => {
          if (!cancelled) setSearchResults(items);
        })
        .finally(() => {
          if (!cancelled) setIsSearching(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const sortedEnderecos = [...enderecos].sort((a, b) => Number(Boolean(b.favorito)) - Number(Boolean(a.favorito)));
  const selectedEndereco = enderecos.find((e) => String(e.id) === selectedEnderecoId) ?? null;
  const hasActiveLocation = Boolean(selectedEndereco || quickLocation);

  const handleConfirmClick = async () => {
    const result = await onConfirmLocation();
    if (result === 'missing_numero') {
      numeroInputRef.current?.focus();
    }
  };

  return (
    <div className="space-y-3">
      {isEditingFromReview ? (
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {onCancelEditReview && (
              <button
                type="button"
                onClick={onCancelEditReview}
                aria-label="Voltar para a revisão"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-forest transition-colors duration-200 hover:bg-surface-subtle"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h1 className="truncate font-display text-lg font-bold text-forest">
              Alterar local de retirada
            </h1>
          </div>

          {onCancelEditReview && (
            <Button type="button" variant="outline" size="sm" onClick={onCancelEditReview}>
              Cancelar
            </Button>
          )}
        </div>
      ) : (
        <StepIndicator
          step={1}
          asMainHeading
          title="Solicitar coleta"
          subtitle=""
        />
      )}

      {/* Mapa no topo com barra de busca flutuante e aproveitamento total no mobile */}
      <div className="relative -mx-3.5 sm:mx-0">
        {onSelectSearchPlace && (
          <div className="absolute top-3 right-16 left-3 z-20 max-w-md">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-emerald" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar rua, local ou CEP..."
                aria-label="Buscar rua, local ou CEP"
                className="h-11 w-full rounded-2xl border border-border bg-surface/95 pr-9 pl-10 text-sm text-ink placeholder:text-muted shadow-lg backdrop-blur-md transition-colors duration-200 focus:border-emerald focus:bg-surface focus:outline-none focus:ring-2 focus:ring-emerald/25"
              />
              {isSearching ? (
                <Loader2 className="absolute right-2.5 h-4 w-4 animate-spin text-emerald" />
              ) : (
                searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    aria-label="Limpar busca"
                    className="absolute right-2 inline-flex h-6 w-6 items-center justify-center rounded-lg text-muted hover:bg-surface-subtle hover:text-forest"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )
              )}
            </div>

            {searchResults.length > 0 && (
              <ul
                role="listbox"
                aria-label="Resultados de endereço"
                className="absolute inset-x-0 top-full z-30 mt-1 max-h-52 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-xl"
              >
                {searchResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSearchPlace(item);
                        setSearchQuery(item.label);
                        setSearchResults([]);
                      }}
                      className="flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-surface-subtle"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-forest">
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="block truncate text-xs text-muted">
                            {item.subtitle}
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <InteractiveMap
          center={mapCenter}
          zoom={mapZoom}
          markerPosition={markerPosition}
          markerLabel={markerLabel}
          interactivePin
          onPinMove={onPinMove}
          showLocateButton
          onLocateClick={onLocateGps}
          isLocating={isLocating}
          heightClass="h-[46dvh] min-h-[320px] max-h-[460px] sm:h-[380px] lg:h-[420px]"
          className="rounded-none border-x-0 sm:rounded-2xl sm:border"
        />
      </div>

      {/* Card único e limpo de Local da retirada */}
      <section className="relative z-10 space-y-3.5 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-5">
        {locationError && (
          <div
            role="status"
            className="flex items-start justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-400"
          >
            <span className="leading-relaxed">{locationError}</span>
            {onDismissLocationError && (
              <button
                type="button"
                onClick={onDismissLocationError}
                aria-label="Fechar aviso"
                className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-amber-700/80 transition-colors hover:bg-amber-500/20 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {quickLocation ? (
              <div className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                  <div className="min-w-0">
                    {quickLocation.resolving ? (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-forest">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald" />
                        Identificando endereço...
                      </p>
                    ) : (
                      <>
                        <p className="truncate text-sm font-semibold text-forest">
                          {quickLocation.logradouro || quickLocation.label || 'Ponto no mapa'}
                          {quickLocation.numero ? `, ${quickLocation.numero}` : ''}
                        </p>
                        {(quickLocation.bairro || quickLocation.cidade) && (
                          <p className="truncate text-xs text-muted">
                            {[
                              quickLocation.bairro,
                              [quickLocation.cidade, quickLocation.estado]
                                .filter(Boolean)
                                .join('/'),
                            ]
                              .filter(Boolean)
                              .join(' • ')}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {!quickLocation.resolving && (
                  <div className="flex flex-wrap items-center gap-2 pl-6">
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={numeroInputRef}
                        type="text"
                        value={quickLocation.numero}
                        onChange={(e) => onUpdateQuickLocationField('numero', e.target.value)}
                        placeholder="Nº"
                        aria-label="Número do endereço"
                        maxLength={20}
                        className="h-10 w-24 rounded-xl border border-border bg-surface-subtle/60 px-2.5 text-sm text-ink placeholder:text-muted focus:border-emerald focus:bg-surface focus:outline-none focus:ring-2 focus:ring-emerald/25"
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateQuickLocationField('numero', 'S/N')}
                        className="h-10 rounded-xl border border-border bg-surface-subtle/50 px-2.5 text-xs font-semibold text-muted transition-colors hover:border-emerald/40 hover:text-forest"
                      >
                        S/N
                      </button>
                    </div>

                    <input
                      type="text"
                      value={quickLocation.complemento}
                      onChange={(e) => onUpdateQuickLocationField('complemento', e.target.value)}
                      placeholder="Apto/Bloco"
                      aria-label="Complemento (opcional)"
                      maxLength={100}
                      className="h-10 w-40 rounded-xl border border-border bg-surface-subtle/60 px-3 text-sm text-ink placeholder:text-muted focus:border-emerald focus:bg-surface focus:outline-none focus:ring-2 focus:ring-emerald/25"
                    />

                    <button
                      type="button"
                      onClick={onEditQuickLocationDetails}
                      className="rounded-lg bg-emerald/10 px-2.5 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald/20"
                    >
                      Editar
                    </button>
                  </div>
                )}
              </div>
            ) : selectedEndereco ? (
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-forest">
                    {selectedEndereco.apelido ? `${selectedEndereco.apelido} — ` : ''}
                    {selectedEndereco.logradouro}, {selectedEndereco.numero}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {selectedEndereco.bairro} • {selectedEndereco.cidade}/{selectedEndereco.estado}
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted">
                {isLocating
                  ? 'Buscando sua localização...'
                  : 'Busque um endereço acima, toque no mapa ou escolha um salvo abaixo.'}
              </p>
            )}
          </div>

          <div className="shrink-0">
            {isEditingFromReview ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                disabled={!hasActiveLocation || isSavingQuickLocation}
                isLoading={isSavingQuickLocation}
                rightIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => void handleConfirmClick()}
                className="sm:w-auto"
              >
                Confirmar endereço
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="md"
                fullWidth
                disabled={!hasActiveLocation || isSavingQuickLocation}
                isLoading={isSavingQuickLocation}
                rightIcon={<ArrowRight className="h-4 w-4" />}
                onClick={() => void handleConfirmClick()}
                className="sm:w-auto"
              >
                Solicitar coleta
              </Button>
            )}
          </div>
        </div>

        {/* Chips compactos de endereços salvos e favoritos em linha única rolável */}
        {isLoading ? (
          <div className="flex gap-2 border-t border-border pt-3">
            <Skeleton className="h-8 w-28 rounded-full" />
            <Skeleton className="h-8 w-32 rounded-full" />
          </div>
        ) : isError ? (
          <div className="border-t border-border pt-3">
            <ErrorState
              message={errorMessage ?? 'Erro ao carregar endereços.'}
              onRetry={onRetry}
            />
          </div>
        ) : (
          <div className="space-y-2 border-t border-border pt-3">
            {sortedEnderecos.length > 0 && (
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Endereços salvos
              </p>
            )}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
              {sortedEnderecos.map((end) => {
                const isSelected = !quickLocation && String(end.id) === selectedEnderecoId;
                const chipLabel = end.apelido
                  ? end.apelido
                  : `${end.logradouro}, ${end.numero}`;

                return (
                  <button
                    key={end.id}
                    type="button"
                    onClick={() => onSelectEndereco(end)}
                    title={`${end.logradouro}, ${end.numero} — ${end.bairro}`}
                    className={[
                      'inline-flex max-w-[200px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors duration-150',
                      isSelected
                        ? 'border-emerald bg-status-progress-bg font-semibold text-emerald shadow-xs'
                        : 'border-border bg-surface-subtle/60 font-medium text-muted hover:border-emerald/40 hover:text-forest',
                    ].join(' ')}
                  >
                    {end.favorito && (
                      <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                    )}
                    <span className="truncate">{chipLabel}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onOpenCreateAddress}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-border px-3 py-1.5 text-xs font-semibold text-emerald transition-colors duration-150 hover:border-emerald hover:bg-emerald/5"
              >
                <Plus className="h-3 w-3" />
                <span>Novo endereço</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
