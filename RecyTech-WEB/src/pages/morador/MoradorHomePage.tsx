import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusPill } from '@/components/ui/StatusPill';
import { authService } from '@/features/auth/auth.service';
import { AddressFormDialog } from '@/features/morador/AddressFormDialog';
import { moradorService } from '@/features/morador/morador.service';
import { useRealtime } from '@/features/realtime/RealtimeContext';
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
import { LIVE_POLLING_MS } from '@/lib/queryClient';
import {
  QuantidadeItem,
  StatusPedido,
  type CreateEnderecoPayload,
  type EnderecoUsuario,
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
  const { isConnected } = useRealtime();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [returningToReview, setReturningToReview] = useState(false);
  const [selectedEnderecoId, setSelectedEnderecoId] = useState<string>('');
  const [draftEndereco, setDraftEndereco] = useState<EnderecoUsuario | null>(null);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<number[]>([]);
  const [defaultVolume, setDefaultVolume] = useState<QuantidadeItem | null>(null);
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
      if (isConnected) return false;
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

  useEffect(() => {
    if (!locationError) return;
    const timer = window.setTimeout(() => setLocationError(null), 6000);
    return () => window.clearTimeout(timer);
  }, [locationError]);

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
      setDefaultVolume(null);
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

    const missingVolume = selectedMaterialIds.some(
      (id) => (perMaterialVolume[id] ?? defaultVolume) == null,
    );
    if (missingVolume) {
      setSubmitError('Selecione a quantidade de lixo antes de confirmar.');
      setStep(3);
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
        quantidade: (perMaterialVolume[idTipoLixo] ?? defaultVolume) as QuantidadeItem,
      })),
    });
  };

  return (
    <div className="space-y-4">
      {/* Banner compacto caso exista coleta em andamento */}
      {step === 1 && activePedido && (
        <Link
          to={`/morador/coletas?detalhes=${activePedido.id}`}
          aria-label={`Ver detalhes da coleta #${activePedido.id} em andamento`}
          className="group flex items-center justify-between gap-3 rounded-2xl border border-emerald/40 bg-surface px-4 py-3 shadow-xs transition-all duration-200 hover:border-emerald/65 hover:bg-surface-subtle/40 hover:shadow-md active:scale-[0.99] active:shadow-none"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald" />
            </span>
            <span className="font-display text-sm font-bold text-forest sm:text-base">
              Coleta em andamento
            </span>
            <StatusPill status={activePedido.status} />
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-emerald" />
        </Link>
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
          onDismissLocationError={() => setLocationError(null)}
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
          defaultVolume={defaultVolume ?? QuantidadeItem.MEDIO}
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
    </div>
  );
}
