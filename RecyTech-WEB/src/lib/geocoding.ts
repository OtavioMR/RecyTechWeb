import { apiClient } from '@/lib/http';
import { fetchAddressByCep, fetchAddressByStreet } from '@/lib/viacep';

export interface Coordinates {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface LocationResult extends Coordinates {
  source: 'gps' | 'ip';
  city?: string;
  region?: string;
}

export interface ReverseGeocodedAddress {
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  latitude: number;
  longitude: number;
}

export type GeolocationErrorCode =
  | 'UNSUPPORTED'
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT';

export class GeolocationError extends Error {
  readonly code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode, message: string) {
    super(message);
    this.name = 'GeolocationError';
    this.code = code;
  }
}

function requestBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function toGeolocationError(err: GeolocationPositionError): GeolocationError {
  if (err.code === err.PERMISSION_DENIED) {
    return new GeolocationError(
      'PERMISSION_DENIED',
      'Permissão de localização negada. Libere o acesso à localização no navegador ou busque seu endereço acima.',
    );
  }
  if (err.code === err.TIMEOUT) {
    return new GeolocationError(
      'TIMEOUT',
      'Tempo esgotado ao buscar sua localização. Tente novamente ou busque seu endereço acima.',
    );
  }
  return new GeolocationError(
    'POSITION_UNAVAILABLE',
    'Não foi possível obter sua localização atual. Busque seu endereço ou toque no mapa.',
  );
}

/**
 * Solicita a localização atual do dispositivo via Geolocation API do navegador.
 * Tenta alta precisão primeiro e, em caso de timeout/indisponibilidade, tenta uma vez
 * com precisão padrão (Wi-Fi/rede do sistema operacional), sem mascarar falhas com IP.
 */
export async function getBrowserLocation(): Promise<Coordinates> {
  if (!navigator.geolocation) {
    throw new GeolocationError(
      'UNSUPPORTED',
      'Seu navegador não possui suporte a geolocalização.',
    );
  }

  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    throw new GeolocationError(
      'PERMISSION_DENIED',
      'A localização automática requer conexão segura (HTTPS ou localhost). Busque seu endereço ou toque no mapa.',
    );
  }

  try {
    const pos = await requestBrowserPosition({
      enableHighAccuracy: true,
      timeout: 10_000,
      maximumAge: 30_000,
    });
    return {
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
    };
  } catch (err) {
    const geoErr = err as GeolocationPositionError | undefined;
    if (geoErr && geoErr.code === geoErr.PERMISSION_DENIED) {
      throw toGeolocationError(geoErr);
    }

    try {
      const pos = await requestBrowserPosition({
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 120_000,
      });
      return {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
    } catch (retryErr) {
      const retryGeoErr = retryErr as GeolocationPositionError | undefined;
      if (retryGeoErr && typeof retryGeoErr.code === 'number') {
        throw toGeolocationError(retryGeoErr);
      }
      throw new GeolocationError(
        'POSITION_UNAVAILABLE',
        'Não foi possível obter sua localização atual. Busque seu endereço ou toque no mapa.',
      );
    }
  }
}

/**
 * Obtém localização aproximada via IP/rede quando o GPS do sistema está bloqueado ou indisponível.
 * REC-27: a consulta passa pelo backend (o navegador não contata provedores de IP de terceiros).
 */
export async function getIpLocation(): Promise<LocationResult> {
  try {
    const { data } = await apiClient.get<{ location: LocationResult | null }>('/geocoding/ip');
    const loc = data?.location;
    if (loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)) {
      return { lat: loc.lat, lng: loc.lng, source: 'ip', city: loc.city, region: loc.region };
    }
  } catch {
    // indisponível: segue para o erro abaixo
  }
  throw new Error('Não foi possível obter sua localização pelo GPS nem pela rede.');
}

/**
 * Obtém a localização atual do dispositivo via Geolocation API do navegador.
 * Não faz fallback silencioso para IP para evitar posicionar o pino no centro da cidade.
 */
export async function getBestLocation(): Promise<LocationResult> {
  const coords = await getBrowserLocation();
  return {
    ...coords,
    source: 'gps',
  };
}

/**
 * Tenta obter a localização pelo GPS do navegador; se indisponível ou negado,
 * faz fallback para localização aproximada via IP/rede.
 */
export async function getLocationWithFallback(): Promise<LocationResult> {
  try {
    const coords = await getBrowserLocation();
    return {
      ...coords,
      source: 'gps',
    };
  } catch {
    try {
      return await getIpLocation();
    } catch {
      throw new Error(
        'Não foi possível achar sua localização automaticamente. Digite seu endereço ou escolha um endereço salvo.',
      );
    }
  }
}

/**
 * Completa campos ausentes (como CEP ou logradouro/bairro) de um rascunho de endereço
 * consultando o ViaCEP antes de salvar.
 */
export async function enrichQuickAddress(draft: {
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  lat: number;
  lng: number;
}): Promise<{
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
  lat: number;
  lng: number;
}> {
  let cep = formatNormalizedCep(draft.cep);
  let logradouro = draft.logradouro.trim();
  const numero = draft.numero.trim();
  let bairro = draft.bairro.trim();
  let cidade = draft.cidade.trim();
  let estado = draft.estado.trim().toUpperCase();

  if (!cep && estado && cidade && logradouro) {
    try {
      const byStreet = await fetchAddressByStreet(estado, cidade, logradouro);
      if (byStreet) {
        cep = formatNormalizedCep(byStreet.cep);
        bairro = bairro || byStreet.bairro;
        logradouro = logradouro || byStreet.logradouro;
      }
    } catch {
      // mantém dados atuais
    }
  }

  if (cep && (!logradouro || !bairro || !cidade || !estado)) {
    try {
      const byCep = await fetchAddressByCep(cep);
      if (byCep) {
        logradouro = logradouro || byCep.logradouro;
        bairro = bairro || byCep.bairro;
        cidade = cidade || byCep.cidade;
        estado = estado || byCep.estado;
      }
    } catch {
      // mantém dados atuais
    }
  }

  return {
    logradouro,
    numero,
    bairro,
    cidade,
    estado,
    cep,
    lat: draft.lat,
    lng: draft.lng,
  };
}

/**
 * Formata um rótulo curto e legível a partir de um endereço geocodificado reversamente.
 */
export function formatReverseGeocodedLabel(addr: ReverseGeocodedAddress): string {
  const logradouro = addr.logradouro.trim();
  const numero = addr.numero.trim();
  const bairro = addr.bairro.trim();
  const cidade = addr.cidade.trim();
  const estado = addr.estado.trim();

  if (logradouro && numero) return `${logradouro}, ${numero}`;
  if (logradouro && bairro) return `${logradouro} — ${bairro}`;
  if (logradouro) return logradouro;
  if (bairro && cidade) return `${bairro}, ${cidade}`;
  if (cidade && estado) return `${cidade}/${estado}`;
  return cidade || '';
}

/**
 * Calcula a distância em metros entre duas coordenadas (fórmula de Haversine).
 */
export function distanceInMeters(a: Coordinates, b: Coordinates): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/**
 * Converte coordenadas geográficas em endereço preenchido (REC-27: via backend, que consulta o OSM).
 */
export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodedAddress> {
  try {
    const { data } = await apiClient.get<ReverseGeocodedAddress>('/geocoding/reverse', {
      params: { lat, lng },
    });
    return data;
  } catch {
    throw new Error('Não foi possível identificar o endereço desta localização.');
  }
}

/** Cache só em memória da aba (some ao recarregar); nada é gravado em storage. */
const geocodeCache = new Map<string, Coordinates | null>();

/**
 * Busca coordenadas de um endereço brasileiro. A cascata de provedores é executada no backend
 * (REC-27); falhas de serviço devolvem `null` sem entrar no cache.
 */
export async function geocodeAddress(addr: {
  logradouro: string;
  numero?: string;
  bairro?: string;
  cidade: string;
  estado: string;
  cep?: string;
}): Promise<Coordinates | null> {
  const street = addr.logradouro.trim();
  const num = (addr.numero ?? '').trim();
  const bairro = (addr.bairro ?? '').trim();
  const city = addr.cidade.trim();
  const state = addr.estado.trim().toUpperCase();
  const cepDigits = (addr.cep ?? '').replace(/\D/g, '');

  const cacheKey = `${street}|${num}|${city}|${state}|${cepDigits}`.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) ?? null;
  }

  const params: Record<string, string> = { logradouro: street, cidade: city, estado: state };
  if (num) params.numero = num;
  if (bairro) params.bairro = bairro;
  if (cepDigits.length === 8) params.cep = `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}`;

  try {
    const { data } = await apiClient.get<{ coordinates: Coordinates | null }>('/geocoding/forward', {
      params,
    });
    const c = data?.coordinates;
    const coords =
      c && Number.isFinite(c.lat) && Number.isFinite(c.lng) ? { lat: c.lat, lng: c.lng } : null;
    geocodeCache.set(cacheKey, coords);
    return coords;
  } catch {
    return null;
  }
}

export interface PlaceAddressParts {
  cep?: string;
  logradouro?: string;
  numero?: string;
  bairro?: string;
  cidade?: string;
  estado?: string;
}

export interface PlaceSuggestion {
  id: string;
  name?: string;
  label: string;
  subtitle: string;
  lat: number;
  lng: number;
  address?: PlaceAddressParts;
}

export interface ResolvedPlaceAddress extends ReverseGeocodedAddress {
  apelido?: string;
}

function formatNormalizedCep(raw?: string): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : '';
}

function buildPlaceApelido(name?: string, logradouro?: string): string | undefined {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return undefined;
  if (logradouro && trimmed.toLowerCase() === logradouro.trim().toLowerCase()) {
    return undefined;
  }
  return trimmed.length > 40 ? trimmed.slice(0, 40).trim() : trimmed;
}

/**
 * Pesquisa locais pelo nome (ex.: "USP", "MASP", "Shopping Eldorado"),
 * ruas, bairros ou CEPs brasileiros com dados reais de endereço.
 */
export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 8 && /^\d{5}-?\d{3}$/.test(trimmed)) {
    try {
      const viaCep = await fetchAddressByCep(digits);
      if (viaCep) {
        const coords = await geocodeAddress({
          logradouro: viaCep.logradouro,
          bairro: viaCep.bairro,
          cidade: viaCep.cidade,
          estado: viaCep.estado,
          cep: digits,
        });
        if (coords) {
          const formattedCep = `${digits.slice(0, 5)}-${digits.slice(5)}`;
          const label = viaCep.logradouro || `CEP ${formattedCep}`;
          const subtitle = [viaCep.bairro, `${viaCep.cidade}/${viaCep.estado}`, formattedCep]
            .filter(Boolean)
            .join(' • ');
          return [
            {
              id: `cep-${digits}`,
              label,
              subtitle,
              lat: coords.lat,
              lng: coords.lng,
              address: {
                cep: formattedCep,
                logradouro: viaCep.logradouro,
                bairro: viaCep.bairro,
                cidade: viaCep.cidade,
                estado: viaCep.estado,
              },
            },
          ];
        }
      }
    } catch {
      // continua para busca textual caso o CEP falhe
    }
  }

  // REC-27: Nominatim/Photon são consultados pelo backend.
  try {
    const { data } = await apiClient.get<PlaceSuggestion[]>('/geocoding/places', {
      params: { q: trimmed },
    });
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/**
 * Resolve e completa todos os dados reais de um local selecionado pela busca
 * (combinando geocodificação reversa e consulta de CEP, ambas via backend, para garantir CEP,
 * logradouro, bairro, cidade, UF e coordenadas precisas).
 */
export async function resolvePlaceDetails(place: PlaceSuggestion): Promise<ResolvedPlaceAddress> {
  let cep = formatNormalizedCep(place.address?.cep);
  let logradouro = (place.address?.logradouro ?? '').trim();
  let numero = (place.address?.numero ?? '').trim();
  let bairro = (place.address?.bairro ?? '').trim();
  let cidade = (place.address?.cidade ?? '').trim();
  let estado = (place.address?.estado ?? '').trim().toUpperCase();

  // Completa campos ausentes usando geocodificação reversa exata das coordenadas
  if (!cep || !logradouro || !bairro || !cidade || !estado) {
    try {
      const reversed = await reverseGeocode(place.lat, place.lng);
      cep = cep || reversed.cep;
      logradouro = logradouro || reversed.logradouro;
      numero = numero || reversed.numero;
      bairro = bairro || reversed.bairro;
      cidade = cidade || reversed.cidade;
      estado = estado || reversed.estado;
    } catch {
      // segue com os dados já disponíveis
    }
  }

  // Se ainda faltar CEP, consulta ViaCEP pelo logradouro/cidade/UF
  if (!cep && estado && cidade && logradouro) {
    const byStreet = await fetchAddressByStreet(estado, cidade, logradouro);
    if (byStreet) {
      cep = formatNormalizedCep(byStreet.cep);
      bairro = bairro || byStreet.bairro;
      logradouro = logradouro || byStreet.logradouro;
    }
  }

  // Se temos CEP mas faltou logradouro ou bairro, enriquece pelos Correios (ViaCEP)
  if (cep && (!logradouro || !bairro || !cidade || !estado)) {
    try {
      const byCep = await fetchAddressByCep(cep);
      if (byCep) {
        logradouro = logradouro || byCep.logradouro;
        bairro = bairro || byCep.bairro;
        cidade = cidade || byCep.cidade;
        estado = estado || byCep.estado;
      }
    } catch {
      // mantém os dados obtidos do OSM
    }
  }

  return {
    apelido: buildPlaceApelido(place.name, logradouro),
    cep,
    logradouro,
    numero,
    bairro,
    cidade,
    estado,
    latitude: place.lat,
    longitude: place.lng,
  };
}
