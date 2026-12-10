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

const STATE_UF_MAP: Record<string, string> = {
  acre: 'AC',
  alagoas: 'AL',
  amapa: 'AP',
  amazonas: 'AM',
  bahia: 'BA',
  ceara: 'CE',
  'distrito federal': 'DF',
  'espirito santo': 'ES',
  goias: 'GO',
  maranhao: 'MA',
  'mato grosso': 'MT',
  'mato grosso do sul': 'MS',
  'minas gerais': 'MG',
  para: 'PA',
  paraiba: 'PB',
  parana: 'PR',
  pernambuco: 'PE',
  piaui: 'PI',
  'rio de janeiro': 'RJ',
  'rio grande do norte': 'RN',
  'rio grande do sul': 'RS',
  rondonia: 'RO',
  roraima: 'RR',
  'santa catarina': 'SC',
  'sao paulo': 'SP',
  sergipe: 'SE',
  tocantins: 'TO',
};

function normalizeUf(stateName?: string, isoCode?: string): string {
  if (isoCode && /^BR-[A-Z]{2}$/i.test(isoCode)) {
    return isoCode.slice(3).toUpperCase();
  }
  if (!stateName) return '';
  const trimmed = stateName.trim();
  if (trimmed.length === 2) return trimmed.toUpperCase();
  const normalized = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return STATE_UF_MAP[normalized] ?? '';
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
 */
export async function getIpLocation(): Promise<LocationResult> {
  try {
    const res = await fetch('https://ipwho.is/', {
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        success?: boolean;
        latitude?: number;
        longitude?: number;
        city?: string;
        region?: string;
      };
      if (
        data.success &&
        typeof data.latitude === 'number' &&
        typeof data.longitude === 'number' &&
        Number.isFinite(data.latitude) &&
        Number.isFinite(data.longitude)
      ) {
        return {
          lat: data.latitude,
          lng: data.longitude,
          source: 'ip',
          city: data.city,
          region: data.region,
        };
      }
    }
  } catch {
    // tenta próximo provedor
  }

  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
      signal: AbortSignal.timeout(5_000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        latitude?: string | number;
        longitude?: string | number;
        city?: string;
        region?: string;
      };
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return {
          lat,
          lng,
          source: 'ip',
          city: data.city,
          region: data.region,
        };
      }
    }
  } catch {
    // falha no provedor secundário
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
 * Converte coordenadas geográficas em endereço preenchido via Nominatim (OpenStreetMap).
 */
export async function reverseGeocode(lat: number, lng: number): Promise<ReverseGeocodedAddress> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
    lat,
  )}&lon=${encodeURIComponent(lng)}&addressdetails=1&accept-language=pt-BR`;

  const response = await fetch(url, { signal: AbortSignal.timeout(6_000) });
  if (!response.ok) {
    throw new Error('Não foi possível identificar o endereço desta localização.');
  }

  const data = (await response.json()) as {
    address?: Record<string, string>;
  };
  const addr = data.address ?? {};

  const rawCep = (addr.postcode ?? '').replace(/\D/g, '');
  const cep = rawCep.length === 8 ? `${rawCep.slice(0, 5)}-${rawCep.slice(5)}` : '';

  return {
    cep,
    logradouro: addr.road || addr.pedestrian || addr.residential || addr.footway || addr.path || '',
    numero: addr.house_number || '',
    bairro: addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || '',
    cidade: addr.city || addr.town || addr.village || addr.municipality || '',
    estado: normalizeUf(addr.state, addr['ISO3166-2-lvl4']),
    latitude: lat,
    longitude: lng,
  };
}

const geocodeCache = new Map<string, Coordinates | null>();

async function queryNominatim(url: string): Promise<Coordinates | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return null;
    const list = (await response.json()) as Array<{ lat: string; lon: string }>;
    if (!list.length) return null;
    const lat = Number(list[0].lat);
    const lng = Number(list[0].lon);
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}

async function queryPhotonSingle(query: string): Promise<Coordinates | null> {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=1`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
    };
    const coords = data.features?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return null;
    const [lng, lat] = coords;
    return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  } catch {
    return null;
  }
}

/**
 * Busca coordenadas precisas de um endereço brasileiro em cascata
 * (Nominatim estruturado -> rua/cidade -> Photon -> CEP -> bairro).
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
  const formattedCep =
    cepDigits.length === 8 ? `${cepDigits.slice(0, 5)}-${cepDigits.slice(5)}` : '';

  const cacheKey = `${street}|${num}|${city}|${state}|${cepDigits}`.toLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey) ?? null;
  }

  let coords: Coordinates | null = null;

  // 1. Nominatim estruturado (sem bairro, pois ViaCEP vs OSM divergem com frequência no Brasil)
  if (street && city) {
    const streetParam = num ? `${num} ${street}` : street;
    coords = await queryNominatim(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&street=${encodeURIComponent(
        streetParam,
      )}&city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}&country=Brazil`,
    );
  }

  // 2. Nominatim textual com rua + cidade + estado
  if (!coords && street && city) {
    coords = await queryNominatim(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
        `${street}, ${city}, ${state}, Brasil`,
      )}`,
    );
  }

  // 3. Photon (Komoot OSM)
  if (!coords && street && city) {
    coords = await queryPhotonSingle(`${street} ${num} ${city} ${state}`.trim());
  }

  // 4. Nominatim por CEP (postalcode)
  if (!coords && formattedCep) {
    coords = await queryNominatim(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&postalcode=${encodeURIComponent(
        formattedCep,
      )}&country=Brazil`,
    );
  }

  // 5. Fallback por bairro + cidade + estado
  if (!coords && bairro && city) {
    coords = await queryNominatim(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(
        `${bairro}, ${city}, ${state}, Brasil`,
      )}`,
    );
  }

  geocodeCache.set(cacheKey, coords);
  return coords;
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

interface NominatimSearchItem {
  place_id?: number;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  address?: Record<string, string>;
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

function extractNominatimAddress(addr?: Record<string, string>): PlaceAddressParts {
  if (!addr) return {};
  return {
    cep: formatNormalizedCep(addr.postcode),
    logradouro: addr.road || addr.pedestrian || addr.residential || addr.footway || '',
    numero: addr.house_number || '',
    bairro: addr.suburb || addr.neighbourhood || addr.quarter || addr.city_district || '',
    cidade: addr.city || addr.town || addr.village || addr.municipality || '',
    estado: normalizeUf(addr.state, addr['ISO3166-2-lvl4']),
  };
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

  // 1. Nominatim (excelente para nomes de locais, siglas brasileiras como USP/MASP, ruas e bairros)
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=br&limit=7&accept-language=pt-BR&q=${encodeURIComponent(
      trimmed,
    )}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6_000) });
    if (response.ok) {
      const list = (await response.json()) as NominatimSearchItem[];
      const seen = new Set<string>();
      const results: PlaceSuggestion[] = [];

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        const parts = extractNominatimAddress(item.address);
        const rawName = (item.name ?? '').trim();
        const streetWithNumber = parts.logradouro
          ? parts.numero
            ? `${parts.logradouro}, ${parts.numero}`
            : parts.logradouro
          : '';

        const label = rawName || streetWithNumber || item.display_name?.split(',')[0]?.trim() || '';
        if (!label) continue;

        const cityState = [parts.cidade, parts.estado].filter(Boolean).join('/');
        const subtitleParts = [
          rawName && streetWithNumber && rawName.toLowerCase() !== parts.logradouro?.toLowerCase()
            ? streetWithNumber
            : '',
          parts.bairro,
          cityState,
          parts.cep,
        ].filter(Boolean);

        const dedupeKey = `${label.toLowerCase()}|${(parts.logradouro ?? '').toLowerCase()}|${(
          parts.cidade ?? ''
        ).toLowerCase()}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        results.push({
          id: `nom-${item.place_id ?? i}-${lat.toFixed(5)}-${lng.toFixed(5)}`,
          name: rawName || undefined,
          label,
          subtitle: subtitleParts.join(' • '),
          lat,
          lng,
          address: parts,
        });

        if (results.length >= 6) break;
      }

      if (results.length > 0) {
        return results;
      }
    }
  } catch {
    // tenta fallback no Photon
  }

  // 2. Fallback: Photon (Komoot OSM) filtrado para o Brasil
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      trimmed,
    )}&limit=8&lat=-23.55&lon=-46.63`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return [];

    const data = (await response.json()) as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: {
          osm_id?: number;
          name?: string;
          street?: string;
          housenumber?: string;
          district?: string;
          locality?: string;
          city?: string;
          state?: string;
          postcode?: string;
          countrycode?: string;
        };
      }>;
    };

    const results: PlaceSuggestion[] = [];
    for (let i = 0; i < (data.features ?? []).length; i++) {
      const f = data.features![i];
      const coords = f.geometry?.coordinates;
      const p = f.properties;
      if (!coords || coords.length < 2 || !p) continue;
      if (p.countrycode && p.countrycode !== 'BR') continue;

      const streetPart = p.street || p.name || '';
      const label =
        p.name && p.street && p.name.toLowerCase() !== p.street.toLowerCase()
          ? p.name
          : p.housenumber && streetPart
            ? `${streetPart}, ${p.housenumber}`
            : streetPart;
      if (!label) continue;

      const uf = normalizeUf(p.state);
      const cep = formatNormalizedCep(p.postcode);
      const cityState = [p.city, uf || p.state].filter(Boolean).join('/');
      const subtitle = [
        p.name && p.street && p.name.toLowerCase() !== p.street.toLowerCase()
          ? p.housenumber
            ? `${p.street}, ${p.housenumber}`
            : p.street
          : '',
        p.district || p.locality,
        cityState,
        cep,
      ]
        .filter(Boolean)
        .join(' • ');

      results.push({
        id: `pho-${p.osm_id ?? i}-${coords[0]}-${coords[1]}`,
        name: p.name || undefined,
        label,
        subtitle,
        lat: coords[1],
        lng: coords[0],
        address: {
          cep,
          logradouro: p.street || '',
          numero: p.housenumber || '',
          bairro: p.district || p.locality || '',
          cidade: p.city || '',
          estado: uf,
        },
      });
    }

    return results;
  } catch {
    return [];
  }
}

/**
 * Resolve e completa todos os dados reais de um local selecionado pela busca
 * (combinando Nominatim, geocodificação reversa e ViaCEP para garantir CEP,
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
