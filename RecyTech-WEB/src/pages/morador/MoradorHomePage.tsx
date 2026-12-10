import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { OrderTimeline } from '@/components/shared/OrderTimeline';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { Button } from '@/components/ui/Button';
import { StatusPill } from '@/components/ui/StatusPill';
import { authService } from '@/features/auth/auth.service';
import { AddressFormDialog } from '@/features/morador/AddressFormDialog';
import { CancelPedidoDialog } from '@/features/morador/CancelPedidoDialog';
import { moradorService } from '@/features/morador/morador.service';
import { StepLocation, type QuickLocationDraft } from '@/features/morador/wizard/StepLocation';
import { StepMaterials } from '@/features/morador/wizard/StepMaterials';
import { StepQuantity } from '@/features/morador/wizard/StepQuantity';
import { StepReview } from '@/features/morador/wizard/StepReview';
import { parseApiError } from '@/lib/errors';
import {
  distanceInMeters,
  enrichQuickAddress,
  formatReverseGeocodedLabel,
  geocodeAddress,
  getBrowserLocation,
  getIpLocation,
  resolvePlaceDetails,
  reverseGeocode,
  type PlaceSuggestion,
} from '@/lib/geocoding';
import { formatAddressLine, formatDateTime } from '@/lib/maps';
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import { getVolumeMeta } from '@/lib/volume';
import {
  QuantidadeItem,
  StatusPedido,
  type CreateEnderecoPayload,
  type EnderecoUsuario,
  type Pedido,
} from '@/types/api';

const ACTIVE_STATUSES = new Set<StatusPedido>([
  StatusPedido.PENDENTE,
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

const DEFAULT_MAP_CENTER: [number, number] = [-23.55052, -46.633308];

/**
 * Tela principal do Morador em 4 etapas:
 * 1. Mapa no topo + Local da retirada compacto com busca, favoritos e GPS sob demanda;
 * 2. Seleção visual de materiais recicláveis;
 * 3. Estimativa amigável de quantidade;
 * 4. Revisão e confirmação com retorno direto ao alterar endereço.
 */
export function MoradorHomePage() {
  const qc = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [returningToReview, setReturningToReview] = useState(false);
  const [selectedEnderecoId, setSelectedEnderecoId] = useState<string>('');
  const [draftEndereco, setDraftEndereco] = useState<EnderecoUsuario | null>(null);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<number[]>([]);
  const [defaultVolume, setDefaultVolume] = useState<QuantidadeItem>(QuantidadeItem.MEDIO);
  const [perMaterialVolume, setPerMaterialVolume] = useState<Record<number, QuantidadeItem>>({});
  const [observacao, setObservacao] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_MAP_CENTER);
  const [mapZoom, setMapZoom] = useState<number>(15);
  const [markerPosition, setMarkerPosition] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isSavingQuickLocation, setIsSavingQuickLocation] = useState(false);
  const [quickLocation, setQuickLocation] = useState<QuickLocationDraft | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [selectionNonce, setSelectionNonce] = useState(0);

  const initialLocateAttemptedRef = useRef(false);
  const advanceAfterAddressCreateRef = useRef(false);
  const reverseGeocodeSeqRef = useRef(0);

  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [gpsAddressDraft, setGpsAddressDraft] = useState<Partial<CreateEnderecoPayload> | undefined>(
    undefined,
  );
  const [cancelTarget, setCancelTarget] = useState<Pedido | null>(null);

  const tiposQuery = useQuery({
    queryKey: ['public', 'tipos-lixo'],
    queryFn: authService.listTiposLixoAtivos,
  });

  const enderecosQuery = useQuery({
    queryKey: ['morador', 'enderecos'],
    queryFn: moradorService.listEnderecos,
  });

  const pedidosQuery = useQuery({
    queryKey: ['morador', 'pedidos'],
    queryFn: () => moradorService.listMeusPedidos(),
    refetchInterval: (query) => {
      const list = query.state.data;
      const hasActive = list?.some((p) => ACTIVE_STATUSES.has(p.status));
      return hasActive ? LIVE_POLLING_MS : false;
    },
    refetchIntervalInBackground: false,
  });

  const enderecos = useMemo(() => enderecosQuery.data ?? [], [enderecosQuery.data]);
  const tipos = useMemo(() => tiposQuery.data ?? [], [tiposQuery.data]);

  const selectedEndereco = useMemo(
    () => enderecos.find((e) => String(e.id) === selectedEnderecoId) ?? null,
    [enderecos, selectedEnderecoId],
  );

  const activeEndereco = selectedEndereco ?? draftEndereco;

  const selectedTipos = useMemo(() => {
    const idSet = new Set(selectedMaterialIds);
    return tipos.filter((t) => idSet.has(t.id));
  }, [tipos, selectedMaterialIds]);

  const activePedido = useMemo(
    () => pedidosQuery.data?.find((p) => ACTIVE_STATUSES.has(p.status)) ?? null,
    [pedidosQuery.data],
  );

  const handleSelectEndereco = useCallback((end: EnderecoUsuario) => {
    reverseGeocodeSeqRef.current += 1;
    setQuickLocation(null);
    setDraftEndereco(null);
    setLocationError(null);
    setSelectedEnderecoId(String(end.id));
    setSelectionNonce((n) => n + 1);
  }, []);

  const populateQuickLocationFromCoords = useCallback(
    async (
      lat: number,
      lng: number,
      source: QuickLocationDraft['source'],
      fallbackLabel: string,
    ) => {
      const seq = ++reverseGeocodeSeqRef.current;
      try {
        const addr = await reverseGeocode(lat, lng);
        if (seq !== reverseGeocodeSeqRef.current) return;
        const label = formatReverseGeocodedLabel(addr) || fallbackLabel;
        setQuickLocation((prev) =>
          prev && prev.lat === lat && prev.lng === lng
            ? {
                ...prev,
                label,
                logradouro: addr.logradouro || prev.logradouro,
                numero: addr.numero || prev.numero,
                bairro: addr.bairro || prev.bairro,
                cidade: addr.cidade || prev.cidade,
                estado: addr.estado || prev.estado,
                cep: addr.cep || prev.cep,
                resolving: false,
              }
            : {
                lat,
                lng,
                source,
                label,
                logradouro: addr.logradouro,
                numero: addr.numero,
                complemento: '',
                bairro: addr.bairro,
                cidade: addr.cidade,
                estado: addr.estado,
                cep: addr.cep,
                resolving: false,
              },
        );
      } catch {
        if (seq !== reverseGeocodeSeqRef.current) return;
        setQuickLocation((prev) =>
          prev
            ? {
                ...prev,
                label: prev.label || fallbackLabel,
                resolving: false,
              }
            : null,
        );
      }
    },
    [],
  );

  // Detecção inicial inteligente:
  // Só usa GPS se a precisão for real (<= 1000m). Caso contrário (ou se falhar),
  // prioriza o endereço favorito/salvo do usuário; se não houver nenhum, centraliza por IP sem pino errado.
  useEffect(() => {
    if (!enderecosQuery.isSuccess || initialLocateAttemptedRef.current) return;
    initialLocateAttemptedRef.current = true;

    let cancelled = false;
    setIsLocating(true);

    void getBrowserLocation()
      .then(async (coords) => {
        if (cancelled) return;
        if (coords.accuracy && coords.accuracy > 1000) {
          throw new Error('INACCURATE_FIX');
        }

        const matched = enderecos.find(
          (e) =>
            e.latitude != null &&
            e.longitude != null &&
            distanceInMeters(
              { lat: coords.lat, lng: coords.lng },
              { lat: e.latitude, lng: e.longitude },
            ) <= 80,
        );

        if (matched) {
          handleSelectEndereco(matched);
          return;
        }

        const pos: [number, number] = [coords.lat, coords.lng];
        setSelectedEnderecoId('');
        setLocationError(null);
        setMapCenter(pos);
        setMapZoom(16);
        setMarkerPosition(pos);
        setQuickLocation({
          lat: coords.lat,
          lng: coords.lng,
          source: 'gps',
          label: 'Identificando endereço...',
          logradouro: '',
          numero: '',
          complemento: '',
          bairro: '',
          cidade: '',
          estado: '',
          cep: '',
          resolving: true,
        });
        await populateQuickLocationFromCoords(
          coords.lat,
          coords.lng,
          'gps',
          'Sua localização atual',
        );
      })
      .catch(async () => {
        if (cancelled) return;
        if (enderecos.length > 0) {
          const preferred = enderecos.find((e) => e.favorito) ?? enderecos[0];
          handleSelectEndereco(preferred);
          return;
        }

        try {
          const ipLoc = await getIpLocation();
          if (cancelled) return;
          setMapCenter([ipLoc.lat, ipLoc.lng]);
          setMapZoom(12);
        } catch {
          // mantém centro padrão se IP falhar
        }
      })
      .finally(() => {
        if (!cancelled) setIsLocating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enderecosQuery.isSuccess, enderecos, handleSelectEndereco, populateQuickLocationFromCoords]);

  const handleLocateGps = async () => {
    setIsLocating(true);
    setLocationError(null);
    try {
      const coords = await getBrowserLocation();
      const matched = enderecos.find(
        (e) =>
          e.latitude != null &&
          e.longitude != null &&
          distanceInMeters(
            { lat: coords.lat, lng: coords.lng },
            { lat: e.latitude, lng: e.longitude },
          ) <= 80,
      );

      if (matched) {
        handleSelectEndereco(matched);
        return;
      }

      const pos: [number, number] = [coords.lat, coords.lng];
      setSelectedEnderecoId('');
      setMapCenter(pos);
      setMapZoom(16);
      setMarkerPosition(pos);
      if (coords.accuracy && coords.accuracy > 1500) {
        setLocationError(
          'Seu dispositivo retornou uma localização aproximada. Arraste o pino ou busque sua rua.',
        );
      }
      setQuickLocation({
        lat: coords.lat,
        lng: coords.lng,
        source: 'gps',
        label: 'Identificando endereço...',
        logradouro: '',
        numero: '',
        complemento: '',
        bairro: '',
        cidade: '',
        estado: '',
        cep: '',
        resolving: true,
      });
      await populateQuickLocationFromCoords(
        coords.lat,
        coords.lng,
        'gps',
        'Sua localização atual',
      );
    } catch {
      setLocationError(
        'Não foi possível obter sua localização precisa. Busque sua rua acima ou toque no mapa.',
      );
    } finally {
      setIsLocating(false);
    }
  };

  // Limpa selectedEnderecoId caso o endereço selecionado tenha sido removido
  useEffect(() => {
    if (
      selectedEnderecoId &&
      enderecos.length > 0 &&
      !enderecos.some((e) => String(e.id) === selectedEnderecoId)
    ) {
      setSelectedEnderecoId('');
    }
  }, [enderecos, selectedEnderecoId]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedEndereco) return;

    const isCentroBairro = /^(centro|sé|se|república|republica|bela vista|consolação|consolacao)$/i.test(
      selectedEndereco.bairro.trim(),
    );
    const looksLikeSpCenterIp =
      selectedEndereco.latitude != null &&
      selectedEndereco.longitude != null &&
      !isCentroBairro &&
      Math.abs(selectedEndereco.latitude - -23.5475) < 0.006 &&
      Math.abs(selectedEndereco.longitude - -46.6361) < 0.006;

    if (
      selectedEndereco.latitude != null &&
      selectedEndereco.longitude != null &&
      !looksLikeSpCenterIp
    ) {
      const pos: [number, number] = [selectedEndereco.latitude, selectedEndereco.longitude];
      setMapCenter(pos);
      setMapZoom(16);
      setMarkerPosition(pos);
      return;
    }

    void geocodeAddress({
      logradouro: selectedEndereco.logradouro,
      numero: selectedEndereco.numero,
      bairro: selectedEndereco.bairro,
      cidade: selectedEndereco.cidade,
      estado: selectedEndereco.estado,
      cep: selectedEndereco.cep,
    }).then((coords) => {
      if (!cancelled && coords) {
        const pos: [number, number] = [coords.lat, coords.lng];
        setMapCenter(pos);
        setMapZoom(16);
        setMarkerPosition(pos);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedEndereco, selectionNonce]);

  const createMutation = useMutation({
    mutationFn: async (params: {
      endereco: EnderecoUsuario;
      isTemporary: boolean;
      observacao?: string;
      itens: Array<{ idTipoLixo: number; quantidade: QuantidadeItem }>;
    }) => {
      if (!params.isTemporary) {
        return moradorService.createPedido({
          idEndereco: params.endereco.id,
          observacao: params.observacao,
          itens: params.itens,
        });
      }

      const created = await moradorService.createEndereco({
        apelido: params.endereco.apelido || undefined,
        cep: params.endereco.cep,
        logradouro: params.endereco.logradouro,
        numero: params.endereco.numero,
        complemento: params.endereco.complemento || undefined,
        bairro: params.endereco.bairro,
        cidade: params.endereco.cidade,
        estado: params.endereco.estado,
        favorito: false,
        latitude: params.endereco.latitude ?? undefined,
        longitude: params.endereco.longitude ?? undefined,
      });

      try {
        return await moradorService.createPedido({
          idEndereco: created.id,
          observacao: params.observacao,
          itens: params.itens,
        });
      } finally {
        await moradorService.deleteEndereco(created.id).catch(() => undefined);
      }
    },
    onSuccess: () => {
      setSubmitError(null);
      setSelectedMaterialIds([]);
      setPerMaterialVolume({});
      setDefaultVolume(QuantidadeItem.MEDIO);
      setObservacao('');
      setDraftEndereco(null);
      setQuickLocation(null);
      setReturningToReview(false);
      setStep(1);
      void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
    },
    onError: (err) => {
      setSubmitError(parseApiError(err).message || 'Não foi possível criar sua solicitação.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) =>
      moradorService.cancelarPedido(id, { motivoCancelamento: motivo }),
    onSuccess: () => {
      setCancelTarget(null);
      void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
    },
    onError: () => {
      setCancelTarget(null);
    },
  });

  const handleMapPinMove = (lat: number, lng: number) => {
    const pos: [number, number] = [lat, lng];
    setSelectedEnderecoId('');
    setLocationError(null);
    setMapCenter(pos);
    setMapZoom(16);
    setMarkerPosition(pos);
    setQuickLocation({
      lat,
      lng,
      source: 'map',
      label: 'Identificando endereço...',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      estado: '',
      cep: '',
      resolving: true,
    });
    void populateQuickLocationFromCoords(lat, lng, 'map', 'Ponto selecionado no mapa');
  };

  const handleSearchSelect = async (place: PlaceSuggestion) => {
    const seq = ++reverseGeocodeSeqRef.current;
    const pos: [number, number] = [place.lat, place.lng];
    setSelectedEnderecoId('');
    setLocationError(null);
    setMapCenter(pos);
    setMapZoom(16);
    setMarkerPosition(pos);
    setQuickLocation({
      lat: place.lat,
      lng: place.lng,
      source: 'search',
      label: place.label,
      logradouro: place.address?.logradouro ?? '',
      numero: place.address?.numero ?? '',
      complemento: '',
      bairro: place.address?.bairro ?? '',
      cidade: place.address?.cidade ?? '',
      estado: place.address?.estado ?? '',
      cep: place.address?.cep ?? '',
      resolving: true,
    });

    try {
      const resolved = await resolvePlaceDetails(place);
      if (seq !== reverseGeocodeSeqRef.current) return;
      setQuickLocation({
        lat: resolved.latitude,
        lng: resolved.longitude,
        source: 'search',
        label: place.label,
        logradouro: resolved.logradouro,
        numero: resolved.numero,
        complemento: '',
        bairro: resolved.bairro,
        cidade: resolved.cidade,
        estado: resolved.estado,
        cep: resolved.cep,
        apelido: resolved.apelido,
        resolving: false,
      });
    } catch {
      if (seq !== reverseGeocodeSeqRef.current) return;
      setQuickLocation((prev) => (prev ? { ...prev, resolving: false } : null));
    }
  };

  const handleUpdateQuickLocationField = (field: 'numero' | 'complemento', value: string) => {
    setQuickLocation((prev) => (prev ? { ...prev, [field]: value } : null));
  };

  const handleEditQuickLocationDetails = () => {
    if (!quickLocation) return;
    setGpsAddressDraft({
      apelido: quickLocation.apelido,
      cep: quickLocation.cep,
      logradouro: quickLocation.logradouro,
      numero: quickLocation.numero,
      complemento: quickLocation.complemento,
      bairro: quickLocation.bairro,
      cidade: quickLocation.cidade,
      estado: quickLocation.estado,
      latitude: quickLocation.lat,
      longitude: quickLocation.lng,
      favorito: enderecos.length === 0,
    });
    advanceAfterAddressCreateRef.current = false;
    setAddressDialogOpen(true);
  };

  const finishLocationStep = () => {
    if (returningToReview) {
      setReturningToReview(false);
      setStep(4);
    } else {
      setStep(2);
    }
  };

  const handleConfirmLocation = async (): Promise<'ok' | 'missing_numero' | 'blocked'> => {
    if (selectedEndereco && !quickLocation) {
      setDraftEndereco(null);
      finishLocationStep();
      return 'ok';
    }

    if (!quickLocation) {
      setLocationError('Selecione ou busque um endereço de retirada.');
      return 'blocked';
    }

    if (quickLocation.resolving) {
      return 'blocked';
    }

    if (!quickLocation.numero.trim()) {
      setLocationError('Informe o número do local (ou toque em "S/N") para continuar.');
      return 'missing_numero';
    }

    setIsSavingQuickLocation(true);
    setLocationError(null);
    try {
      const enriched = await enrichQuickAddress({
        logradouro: quickLocation.logradouro,
        numero: quickLocation.numero,
        bairro: quickLocation.bairro,
        cidade: quickLocation.cidade,
        estado: quickLocation.estado,
        cep: quickLocation.cep,
        lat: quickLocation.lat,
        lng: quickLocation.lng,
      });

      const hasValidCep = /^\d{5}-?\d{3}$/.test(enriched.cep);
      const hasValidUf = /^[A-Z]{2}$/.test(enriched.estado);
      const isComplete =
        Boolean(enriched.logradouro) &&
        Boolean(enriched.numero) &&
        Boolean(enriched.bairro) &&
        Boolean(enriched.cidade) &&
        hasValidUf &&
        hasValidCep;

      if (!isComplete) {
        setGpsAddressDraft({
          apelido: quickLocation.apelido,
          cep: enriched.cep,
          logradouro: enriched.logradouro,
          numero: enriched.numero,
          complemento: quickLocation.complemento,
          bairro: enriched.bairro,
          cidade: enriched.cidade,
          estado: enriched.estado,
          latitude: enriched.lat,
          longitude: enriched.lng,
          favorito: enderecos.length === 0,
        });
        advanceAfterAddressCreateRef.current = true;
        setAddressDialogOpen(true);
        return 'blocked';
      }

      const tempDraft: EnderecoUsuario = {
        id: -1,
        logradouro: enriched.logradouro,
        numero: enriched.numero,
        complemento: quickLocation.complemento.trim() || null,
        bairro: enriched.bairro,
        cidade: enriched.cidade,
        estado: enriched.estado,
        cep: enriched.cep,
        apelido: quickLocation.apelido || null,
        favorito: false,
        latitude: enriched.lat,
        longitude: enriched.lng,
      };

      setDraftEndereco(tempDraft);
      setSelectedEnderecoId('');
      setLocationError(null);
      finishLocationStep();
      return 'ok';
    } catch (error) {
      setLocationError(
        parseApiError(error).message || 'Não foi possível validar este local de retirada.',
      );
      return 'blocked';
    } finally {
      setIsSavingQuickLocation(false);
    }
  };

  const handleAddressCreated = (saved: EnderecoUsuario) => {
    reverseGeocodeSeqRef.current += 1;
    void qc.invalidateQueries({ queryKey: ['morador', 'enderecos'] });
    setSelectedEnderecoId(String(saved.id));
    setSelectionNonce((n) => n + 1);
    setGpsAddressDraft(undefined);
    setQuickLocation(null);
    setLocationError(null);
    if (saved.latitude != null && saved.longitude != null) {
      const pos: [number, number] = [saved.latitude, saved.longitude];
      setMapCenter(pos);
      setMarkerPosition(pos);
    }
    if (advanceAfterAddressCreateRef.current) {
      advanceAfterAddressCreateRef.current = false;
      finishLocationStep();
    }
  };

  const toggleMaterial = (idTipoLixo: number) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(idTipoLixo) ? prev.filter((id) => id !== idTipoLixo) : [...prev, idTipoLixo],
    );
  };

  const handleConfirmOrder = () => {
    if (!activeEndereco) {
      setStep(1);
      return;
    }
    if (selectedMaterialIds.length === 0) {
      setStep(2);
      return;
    }

    setSubmitError(null);
    const trimmedObs = observacao.trim();
    createMutation.mutate({
      endereco: activeEndereco,
      isTemporary: !selectedEndereco && Boolean(draftEndereco),
      observacao: trimmedObs.length > 0 ? trimmedObs : undefined,
      itens: selectedMaterialIds.map((idTipoLixo) => ({
        idTipoLixo,
        quantidade: perMaterialVolume[idTipoLixo] ?? defaultVolume,
      })),
    });
  };

  const canCancelActive =
    activePedido &&
    (activePedido.status === StatusPedido.PENDENTE ||
      activePedido.status === StatusPedido.ACEITO);

  return (
    <div className="space-y-4">
      {/* Acompanhamento ao vivo caso exista coleta em andamento */}
      {step === 1 && activePedido && (
        <section
          aria-label="Coleta em andamento"
          className="rounded-2xl border border-emerald/35 bg-surface p-4 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-2.5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-forest">
                  Coleta #{activePedido.id} em andamento
                </h2>
                <StatusPill status={activePedido.status} />
              </div>
              <p className="mt-0.5 text-xs text-muted tabular-nums">
                Solicitada em {formatDateTime(activePedido.criadoEm)}
              </p>
            </div>

            {canCancelActive && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCancelTarget(activePedido)}
              >
                Cancelar solicitação
              </Button>
            )}
          </div>

          <div className="mt-3.5">
            <OrderTimeline
              status={activePedido.status}
              cancelReason={activePedido.motivoCancelamento}
            />
          </div>

          <div className="mt-3.5 grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                Endereço de retirada
              </p>
              <p className="mt-0.5 text-sm font-medium text-ink">
                {formatAddressLine(activePedido.endereco)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-muted">
                Catador responsável
              </p>
              <div className="mt-0.5 flex items-center gap-2">
                {activePedido.catador && (
                  <UserAvatar
                    name={activePedido.catador.nomeCompleto}
                    avatarUrl={activePedido.catador.avatarUrl}
                    size="sm"
                  />
                )}
                <p className="text-sm text-ink">
                  {activePedido.catador
                    ? activePedido.catador.nomeCompleto
                    : 'Aguardando catador próximo aceitar'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
            {activePedido.itens.map((item) => (
              <span
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-lg bg-surface-subtle px-2.5 py-1 text-xs text-forest"
              >
                <span className="font-semibold">{item.tipoLixo.nome}</span>
                <span className="text-muted">({getVolumeMeta(item.quantidade).shortLabel})</span>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Fluxo de 4 Etapas */}
      {step === 1 && (
        <StepLocation
          enderecos={enderecos}
          isLoading={enderecosQuery.isLoading}
          isError={enderecosQuery.isError}
          onRetry={() => void enderecosQuery.refetch()}
          selectedEnderecoId={selectedEnderecoId}
          onSelectEndereco={handleSelectEndereco}
          quickLocation={quickLocation}
          onUpdateQuickLocationField={handleUpdateQuickLocationField}
          onEditQuickLocationDetails={handleEditQuickLocationDetails}
          locationError={locationError}
          mapCenter={mapCenter}
          mapZoom={mapZoom}
          markerPosition={markerPosition}
          markerLabel={
            quickLocation
              ? quickLocation.label || 'Ponto selecionado no mapa'
              : selectedEndereco
                ? `${selectedEndereco.logradouro}, ${selectedEndereco.numero}`
                : 'Sua localização'
          }
          isLocating={isLocating}
          isSavingQuickLocation={isSavingQuickLocation}
          onLocateGps={() => void handleLocateGps()}
          onPinMove={handleMapPinMove}
          onSelectSearchPlace={(place) => void handleSearchSelect(place)}
          onOpenCreateAddress={() => {
            setGpsAddressDraft(undefined);
            advanceAfterAddressCreateRef.current = false;
            setAddressDialogOpen(true);
          }}
          isEditingFromReview={returningToReview}
          onCancelEditReview={() => {
            setReturningToReview(false);
            setStep(4);
          }}
          onConfirmLocation={handleConfirmLocation}
        />
      )}

      {step === 2 && (
        <StepMaterials
          tipos={tipos}
          isLoading={tiposQuery.isLoading}
          isError={tiposQuery.isError}
          onRetry={() => void tiposQuery.refetch()}
          selectedIds={selectedMaterialIds}
          onToggle={toggleMaterial}
          onBack={() => {
            setSubmitError(null);
            setStep(1);
          }}
          onNext={() => {
            setSubmitError(null);
            setStep(3);
          }}
        />
      )}

      {step === 3 && (
        <StepQuantity
          selectedTipos={selectedTipos}
          defaultVolume={defaultVolume}
          perMaterialVolume={perMaterialVolume}
          onSelectDefaultVolume={setDefaultVolume}
          onSelectMaterialVolume={(id, qty) =>
            setPerMaterialVolume((prev) => ({ ...prev, [id]: qty }))
          }
          onBack={() => {
            setSubmitError(null);
            setStep(2);
          }}
          onNext={() => {
            setSubmitError(null);
            setStep(4);
          }}
        />
      )}

      {step === 4 && activeEndereco && (
        <StepReview
          endereco={activeEndereco}
          mapCenter={
            activeEndereco.latitude != null && activeEndereco.longitude != null
              ? [activeEndereco.latitude, activeEndereco.longitude]
              : mapCenter
          }
          selectedTipos={selectedTipos}
          defaultVolume={defaultVolume}
          perMaterialVolume={perMaterialVolume}
          observacao={observacao}
          onChangeObservacao={setObservacao}
          isSubmitting={createMutation.isPending}
          submitError={submitError}
          onEditLocation={() => {
            setSubmitError(null);
            setReturningToReview(true);
            setStep(1);
          }}
          onEditMaterials={() => {
            setSubmitError(null);
            setStep(2);
          }}
          onBack={() => {
            setSubmitError(null);
            setStep(3);
          }}
          onConfirm={handleConfirmOrder}
        />
      )}

      <AddressFormDialog
        open={addressDialogOpen}
        onOpenChange={(open) => {
          setAddressDialogOpen(open);
          if (!open) {
            advanceAfterAddressCreateRef.current = false;
          }
        }}
        initialValues={gpsAddressDraft}
        defaultFavorito={enderecos.length === 0}
        onSuccess={handleAddressCreated}
      />

      <CancelPedidoDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        isLoading={cancelMutation.isPending}
        onConfirm={(motivo) => {
          if (cancelTarget) {
            cancelMutation.mutate({ id: cancelTarget.id, motivo });
          }
        }}
      />
    </div>
  );
}
