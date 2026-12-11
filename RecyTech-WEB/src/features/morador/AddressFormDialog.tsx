import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Crosshair, Loader2, MapPin, Search, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { moradorService } from '@/features/morador/morador.service';
import { parseApiError } from '@/lib/errors';
import {
  geocodeAddress,
  getBestLocation,
  resolvePlaceDetails,
  reverseGeocode,
  searchPlaces,
  type PlaceSuggestion,
} from '@/lib/geocoding';
import { formatCepInput } from '@/lib/maps';
import { fetchAddressByCep } from '@/lib/viacep';
import type { CreateEnderecoPayload, EnderecoUsuario } from '@/types/api';

const QUICK_LABELS = ['Casa', 'Trabalho', 'Condomínio'];

const addressSchema = z.object({
  apelido: z.string().trim().max(40, 'Máximo de 40 caracteres.').optional(),
  cep: z
    .string()
    .trim()
    .regex(/^\d{5}-?\d{3}$/, 'Informe um CEP válido (ex.: 01001-000).'),
  logradouro: z.string().trim().min(1, 'O logradouro é obrigatório.').max(150),
  numero: z.string().trim().min(1, 'O número é obrigatório.').max(20),
  complemento: z.string().trim().max(100).optional(),
  bairro: z.string().trim().min(1, 'O bairro é obrigatório.').max(100),
  cidade: z.string().trim().min(1, 'A cidade é obrigatória.').max(100),
  estado: z
    .string()
    .trim()
    .length(2, 'Use a sigla UF com 2 letras (ex.: SP).')
    .transform((v) => v.toUpperCase()),
  favorito: z.boolean().optional(),
});

type AddressFormValues = z.infer<typeof addressSchema>;

interface AddressFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingAddress?: EnderecoUsuario | null;
  initialValues?: Partial<CreateEnderecoPayload>;
  defaultFavorito?: boolean;
  onSuccess: (saved: EnderecoUsuario) => void;
}

/**
 * Modal de criação e edição de endereço do morador com:
 * - Busca inteligente pelo nome do local (ex.: USP, MASP, shopping, rua);
 * - Consulta automática de CEP (via backend);
 * - Preenchimento por GPS (Geolocation + geocodificação reversa via backend);
 * - Apelido rápido (Casa, Trabalho, etc.) e opção de marcar como Favorito.
 */
export function AddressFormDialog({
  open,
  onOpenChange,
  editingAddress,
  initialValues,
  defaultFavorito = false,
  onSuccess,
}: AddressFormDialogProps) {
  const [lookingUpCep, setLookingUpCep] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<PlaceSuggestion[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState(false);
  const [hasSearchedPlaces, setHasSearchedPlaces] = useState(false);
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);
  const [matchedPlaceLabel, setMatchedPlaceLabel] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
  });

  const currentApelido = watch('apelido') ?? '';
  const isFavorito = Boolean(watch('favorito'));

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    setPlaceQuery('');
    setPlaceResults([]);
    setIsSearchingPlaces(false);
    setHasSearchedPlaces(false);
    setIsResolvingPlace(false);
    setMatchedPlaceLabel(null);
    if (editingAddress) {
      reset({
        apelido: editingAddress.apelido ?? '',
        cep: editingAddress.cep,
        logradouro: editingAddress.logradouro,
        numero: editingAddress.numero,
        complemento: editingAddress.complemento ?? '',
        bairro: editingAddress.bairro,
        cidade: editingAddress.cidade,
        estado: editingAddress.estado,
        favorito: Boolean(editingAddress.favorito),
      });
      setCoords(
        editingAddress.latitude != null && editingAddress.longitude != null
          ? { lat: editingAddress.latitude, lng: editingAddress.longitude }
          : null,
      );
    } else {
      reset({
        apelido: initialValues?.apelido ?? '',
        cep: initialValues?.cep ?? '',
        logradouro: initialValues?.logradouro ?? '',
        numero: initialValues?.numero ?? '',
        complemento: initialValues?.complemento ?? '',
        bairro: initialValues?.bairro ?? '',
        cidade: initialValues?.cidade ?? '',
        estado: initialValues?.estado ?? '',
        favorito: initialValues?.favorito ?? defaultFavorito,
      });
      setCoords(
        initialValues?.latitude != null && initialValues?.longitude != null
          ? { lat: initialValues.latitude, lng: initialValues.longitude }
          : null,
      );
    }
  }, [open, editingAddress, initialValues, defaultFavorito, reset]);

  useEffect(() => {
    const trimmed = placeQuery.trim();
    if (trimmed.length < 3 || trimmed === matchedPlaceLabel) {
      setPlaceResults([]);
      setIsSearchingPlaces(false);
      setHasSearchedPlaces(false);
      return;
    }

    let cancelled = false;
    setIsSearchingPlaces(true);
    setHasSearchedPlaces(false);
    const timer = window.setTimeout(() => {
      void searchPlaces(trimmed)
        .then((items) => {
          if (!cancelled) {
            setPlaceResults(items);
            setHasSearchedPlaces(true);
          }
        })
        .finally(() => {
          if (!cancelled) setIsSearchingPlaces(false);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [placeQuery, matchedPlaceLabel]);

  const handleSelectPlace = async (place: PlaceSuggestion) => {
    setPlaceResults([]);
    setHasSearchedPlaces(false);
    setMatchedPlaceLabel(place.label);
    setPlaceQuery(place.label);
    setIsResolvingPlace(true);

    try {
      const resolved = await resolvePlaceDetails(place);
      setCoords({ lat: resolved.latitude, lng: resolved.longitude });

      if (resolved.apelido) {
        setValue('apelido', resolved.apelido, { shouldValidate: true });
      }
      if (resolved.cep) {
        setValue('cep', formatCepInput(resolved.cep), { shouldValidate: true });
      }
      if (resolved.logradouro) {
        setValue('logradouro', resolved.logradouro, { shouldValidate: true });
      }
      if (resolved.numero) {
        setValue('numero', resolved.numero, { shouldValidate: true });
      } else {
        setValue('numero', '', { shouldValidate: false });
      }
      if (resolved.bairro) {
        setValue('bairro', resolved.bairro, { shouldValidate: true });
      }
      if (resolved.cidade) {
        setValue('cidade', resolved.cidade, { shouldValidate: true });
      }
      if (resolved.estado) {
        setValue('estado', resolved.estado.toUpperCase(), { shouldValidate: true });
      }

      if (!resolved.numero) {
        toast.success(`Endereço de "${place.label}" preenchido! Confira o número (ou use S/N).`);
        setFocus('numero');
      } else if (!resolved.cep) {
        toast.info(`Local "${place.label}" encontrado! Confira o CEP antes de salvar.`);
        setFocus('cep');
      } else {
        toast.success(`Dados reais de "${place.label}" preenchidos automaticamente.`);
      }
    } catch {
      toast.error('Não foi possível carregar todos os detalhes deste local. Complete manualmente.');
    } finally {
      setIsResolvingPlace(false);
    }
  };

  const handleCepLookup = async (rawCep: string) => {
    const digits = rawCep.replace(/\D/g, '');
    if (digits.length !== 8) return;

    setLookingUpCep(true);
    try {
      const result = await fetchAddressByCep(digits);
      if (result) {
        setCoords(null);
        if (result.logradouro) setValue('logradouro', result.logradouro, { shouldValidate: true });
        if (result.bairro) setValue('bairro', result.bairro, { shouldValidate: true });
        if (result.cidade) setValue('cidade', result.cidade, { shouldValidate: true });
        if (result.estado) setValue('estado', result.estado, { shouldValidate: true });
        setFocus('numero');
      }
    } catch (error) {
      toast.info(
        error instanceof Error
          ? `${error.message} Você pode preencher o endereço manualmente.`
          : 'CEP não localizado. Preencha os campos manualmente.',
      );
    } finally {
      setLookingUpCep(false);
    }
  };

  const handleUseGps = async () => {
    setLocatingGps(true);
    try {
      const loc = await getBestLocation();
      if (loc.source === 'gps') {
        setCoords({ lat: loc.lat, lng: loc.lng });
      } else {
        setCoords(null);
      }
      const addr = await reverseGeocode(loc.lat, loc.lng);
      if (addr.cep) setValue('cep', addr.cep, { shouldValidate: true });
      if (addr.logradouro) setValue('logradouro', addr.logradouro, { shouldValidate: true });
      if (addr.numero) setValue('numero', addr.numero, { shouldValidate: true });
      if (addr.bairro) setValue('bairro', addr.bairro, { shouldValidate: true });
      if (addr.cidade) setValue('cidade', addr.cidade, { shouldValidate: true });
      if (addr.estado) setValue('estado', addr.estado, { shouldValidate: true });
      if (loc.source === 'ip') {
        toast.info('Localização aproximada via rede! Confira a rua, número ou informe seu CEP.');
      } else {
        toast.success('Localização capturada! Confira o número e salve.');
      }
      if (!addr.numero) setFocus('numero');
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Não foi possível localizar agora.',
      );
    } finally {
      setLocatingGps(false);
    }
  };

  const onSubmit = async (values: AddressFormValues) => {
    setServerError(null);

    let resolvedCoords = coords;
    if (!resolvedCoords) {
      resolvedCoords = await geocodeAddress({
        logradouro: values.logradouro,
        numero: values.numero,
        bairro: values.bairro,
        cidade: values.cidade,
        estado: values.estado.toUpperCase(),
        cep: values.cep,
      });
    }

    const payload: CreateEnderecoPayload = {
      apelido: values.apelido?.trim() || undefined,
      cep: values.cep,
      logradouro: values.logradouro,
      numero: values.numero,
      complemento: values.complemento?.trim() || undefined,
      bairro: values.bairro,
      cidade: values.cidade,
      estado: values.estado.toUpperCase(),
      favorito: Boolean(values.favorito),
      latitude: resolvedCoords?.lat,
      longitude: resolvedCoords?.lng,
    };

    try {
      const saved = editingAddress
        ? await moradorService.updateEndereco(editingAddress.id, payload)
        : await moradorService.createEndereco(payload);

      toast.success(editingAddress ? 'Endereço atualizado.' : 'Endereço cadastrado.');
      onSuccess(saved);
      onOpenChange(false);
    } catch (error) {
      setServerError(parseApiError(error).message);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editingAddress ? 'Editar endereço' : 'Novo endereço de coleta'}
      description="Digite o nome do local (ex.: USP), use sua localização ou informe o CEP para preencher automaticamente."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-2.5 rounded-xl border border-border bg-surface-subtle/50 p-3.5">
          <div className="relative">
            <label
              htmlFor="address-place-search"
              className="mb-1.5 block text-sm font-semibold text-forest"
            >
              Buscar pelo nome do local ou endereço
            </label>
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-emerald" />
              <input
                id="address-place-search"
                type="text"
                value={placeQuery}
                onChange={(e) => {
                  setPlaceQuery(e.target.value);
                  if (matchedPlaceLabel && e.target.value !== matchedPlaceLabel) {
                    setMatchedPlaceLabel(null);
                  }
                }}
                placeholder="Ex.: USP, MASP, Shopping Eldorado, Av. Paulista..."
                autoComplete="off"
                className="h-11 w-full rounded-xl border border-border bg-surface pr-10 pl-10 text-sm text-ink placeholder:text-muted/75 transition-colors duration-200 focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/25"
              />
              {isSearchingPlaces || isResolvingPlace ? (
                <Loader2 className="absolute right-3.5 h-4 w-4 animate-spin text-emerald" />
              ) : (
                placeQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlaceQuery('');
                      setPlaceResults([]);
                      setHasSearchedPlaces(false);
                      setMatchedPlaceLabel(null);
                    }}
                    aria-label="Limpar busca de local"
                    className="absolute right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface-subtle hover:text-forest"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )
              )}
            </div>

            {placeResults.length > 0 && (
              <ul
                role="listbox"
                aria-label="Sugestões de locais"
                className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-border bg-surface p-1.5 shadow-lg"
              >
                {placeResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => void handleSelectPlace(item)}
                      className="flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition-colors duration-150 hover:bg-surface-subtle"
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
                      <div className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-forest">
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="block truncate text-xs text-muted">{item.subtitle}</span>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {hasSearchedPlaces && !isSearchingPlaces && placeResults.length === 0 && (
              <p className="mt-2 text-xs text-muted">
                Nenhum local encontrado com esse nome. Tente incluir a cidade ou informe o CEP abaixo.
              </p>
            )}

            {matchedPlaceLabel && !isResolvingPlace && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  Endereço preenchido a partir de &ldquo;{matchedPlaceLabel}&rdquo;.
                </span>
              </p>
            )}
          </div>

          {!editingAddress && (
            <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-2.5">
              <span className="text-xs text-muted">Ou preencha pela sua posição atual:</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={locatingGps}
                leftIcon={<Crosshair className="h-3.5 w-3.5 text-emerald" />}
                onClick={() => void handleUseGps()}
              >
                Usar GPS
              </Button>
            </div>
          )}
        </div>

        <div>
          <span className="mb-1.5 block text-sm font-medium text-ink">
            Apelido do local (opcional)
          </span>
          <div className="mb-2 flex flex-wrap gap-2">
            {QUICK_LABELS.map((tag) => {
              const active = currentApelido.trim().toLowerCase() === tag.toLowerCase();
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setValue('apelido', active ? '' : tag)}
                  className={[
                    'rounded-lg border px-3 py-1 text-xs font-medium transition-colors duration-200',
                    active
                      ? 'border-emerald bg-status-progress-bg text-emerald'
                      : 'border-border bg-surface-subtle text-muted hover:text-ink',
                  ].join(' ')}
                >
                  {tag}
                </button>
              );
            })}
          </div>
          <Input
            label="Nome personalizado"
            placeholder="Ex.: USP, Casa da praia, Escritório..."
            error={errors.apelido?.message}
            {...register('apelido')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="relative">
            <Input
              label="CEP"
              placeholder="01001-000"
              className="tabular-nums"
              error={errors.cep?.message}
              {...register('cep', {
                onChange: (e) => {
                  const formatted = formatCepInput(e.target.value);
                  e.target.value = formatted;
                  if (formatted.replace(/\D/g, '').length === 8) {
                    void handleCepLookup(formatted);
                  }
                },
              })}
            />
            {lookingUpCep && (
              <span className="mt-1 inline-flex items-center gap-1.5 text-xs text-emerald">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Buscando CEP...
              </span>
            )}
          </div>

          <Input
            label="Estado (UF)"
            placeholder="SP"
            maxLength={2}
            className="uppercase"
            error={errors.estado?.message}
            {...register('estado')}
          />
        </div>

        <Input
          label="Logradouro"
          placeholder="Rua, avenida ou travessa"
          error={errors.logradouro?.message}
          {...register('logradouro')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Input
              label="Número"
              placeholder="123 ou S/N"
              className="tabular-nums"
              error={errors.numero?.message}
              {...register('numero')}
            />
            <button
              type="button"
              onClick={() => setValue('numero', 'S/N', { shouldValidate: true })}
              className="mt-1 text-xs font-medium text-emerald hover:underline"
            >
              Local sem número? Usar S/N
            </button>
          </div>
          <Input
            label="Complemento (opcional)"
            placeholder="Apto 42, Bloco B, Portaria 1"
            error={errors.complemento?.message}
            {...register('complemento')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Bairro"
            placeholder="Centro"
            error={errors.bairro?.message}
            {...register('bairro')}
          />
          <Input
            label="Cidade"
            placeholder="São Paulo"
            error={errors.cidade?.message}
            {...register('cidade')}
          />
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-surface-subtle/60 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Star
              className={`h-4 w-4 ${
                isFavorito ? 'fill-amber-400 text-amber-500' : 'text-muted'
              }`}
            />
            <div>
              <span className="block text-sm font-semibold text-forest">
                Salvar como endereço favorito
              </span>
              <span className="block text-xs text-muted">
                Aparece primeiro para pedir coleta em um toque.
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4 accent-emerald"
            {...register('favorito')}
          />
        </label>

        {serverError && (
          <div
            role="alert"
            className="rounded-xl border border-status-cancel-fg/25 bg-status-cancel-bg px-4 py-3 text-sm text-status-cancel-fg"
          >
            {serverError}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            {editingAddress ? 'Salvar endereço' : 'Cadastrar endereço'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
