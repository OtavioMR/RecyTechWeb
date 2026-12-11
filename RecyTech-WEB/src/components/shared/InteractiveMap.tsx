import * as maplibregl from 'maplibre-gl';
import { Crosshair, Loader2, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTheme, type ResolvedTheme } from '@/features/theme/ThemeContext';

const DEFAULT_CENTER: [number, number] = [-23.55052, -46.633308];

const LIGHT_STYLE = 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json';
const LIGHT_FALLBACK_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

const RASTER_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
    },
  ],
};

function getPrimaryStyle(theme: ResolvedTheme): string {
  return theme === 'dark' ? DARK_STYLE : LIGHT_STYLE;
}

function toLngLat(latLng: [number, number]): [number, number] {
  return [latLng[1], latLng[0]];
}

function createPinElement(
  pulse: boolean,
  theme: ResolvedTheme,
  label?: string,
): HTMLDivElement {
  const isDark = theme === 'dark';
  const pinColor = isDark ? '#10B981' : '#0B7A53';
  const wrapper = document.createElement('div');
  wrapper.style.position = 'relative';
  wrapper.style.display = 'flex';
  wrapper.style.flexDirection = 'column';
  wrapper.style.alignItems = 'center';
  wrapper.style.cursor = 'pointer';
  wrapper.style.userSelect = 'none';

  if (label) {
    const pill = document.createElement('div');
    pill.textContent = label;
    pill.style.maxWidth = '220px';
    pill.style.overflow = 'hidden';
    pill.style.textOverflow = 'ellipsis';
    pill.style.whiteSpace = 'nowrap';
    pill.style.background = isDark ? '#111111' : '#093326';
    pill.style.color = '#ffffff';
    pill.style.padding = '4px 11px';
    pill.style.borderRadius = '9999px';
    pill.style.fontSize = '11px';
    pill.style.fontWeight = '600';
    pill.style.lineHeight = '1.3';
    pill.style.boxShadow = isDark
      ? '0 6px 18px rgba(0, 0, 0, 0.7)'
      : '0 4px 12px rgba(0, 0, 0, 0.28)';
    pill.style.border = isDark
      ? '1.5px solid rgba(16, 185, 129, 0.75)'
      : '1.5px solid rgba(255, 255, 255, 0.9)';
    pill.style.marginBottom = '4px';
    wrapper.appendChild(pill);
  }

  const pinBox = document.createElement('div');
  pinBox.style.position = 'relative';
  pinBox.style.width = '38px';
  pinBox.style.height = '46px';
  pinBox.style.display = 'flex';
  pinBox.style.alignItems = 'center';
  pinBox.style.justifyContent = 'center';
  pinBox.style.filter = isDark
    ? 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.85))'
    : 'drop-shadow(0 5px 10px rgba(0, 0, 0, 0.34))';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag: string, attrs: Record<string, string>) => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };
  const svg = svgEl('svg', {
    width: '38',
    height: '46',
    viewBox: '0 0 38 46',
    fill: 'none',
  });
  svg.appendChild(
    svgEl('path', {
      d: 'M19 2C9.611 2 2 9.611 2 19c0 12.2 17 25 17 25s17-12.8 17-25C36 9.611 28.389 2 19 2z',
      fill: pinColor,
      stroke: '#FFFFFF',
      'stroke-width': '2.5',
    }),
  );
  svg.appendChild(svgEl('circle', { cx: '19', cy: '18.5', r: '7.5', fill: '#FFFFFF' }));
  svg.appendChild(svgEl('circle', { cx: '19', cy: '18.5', r: '3.5', fill: pinColor }));
  pinBox.appendChild(svg);
  wrapper.appendChild(pinBox);

  const ground = document.createElement('div');
  ground.style.position = 'relative';
  ground.style.width = '18px';
  ground.style.height = '6px';
  ground.style.marginTop = '-3px';
  ground.style.display = 'flex';
  ground.style.alignItems = 'center';
  ground.style.justifyContent = 'center';

  if (pulse) {
    const ring = document.createElement('span');
    ring.className = 'rt-pin-pulse';
    ring.style.position = 'absolute';
    ring.style.width = '24px';
    ring.style.height = '24px';
    ring.style.borderRadius = '9999px';
    ring.style.background = isDark
      ? 'rgba(16, 185, 129, 0.45)'
      : 'rgba(11, 122, 83, 0.35)';
    ground.appendChild(ring);
  }

  const shadow = document.createElement('span');
  shadow.style.position = 'relative';
  shadow.style.width = '14px';
  shadow.style.height = '5px';
  shadow.style.borderRadius = '9999px';
  shadow.style.background = 'rgba(0, 0, 0, 0.36)';
  shadow.style.filter = 'blur(1px)';
  ground.appendChild(shadow);

  wrapper.appendChild(ground);

  return wrapper;
}

interface InteractiveMapProps {
  center?: [number, number];
  zoom?: number;
  markerPosition?: [number, number] | null;
  markerLabel?: string;
  pulseMarker?: boolean;
  interactivePin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  showLocateButton?: boolean;
  onLocateClick?: () => void;
  isLocating?: boolean;
  locationHint?: string;
  heightClass?: string;
  className?: string;
}

/**
 * Mapa vetorial interativo baseado em MapLibre GL JS com estilos OpenFreeMap / CARTO,
 * troca automática entre modo claro e escuro, marcador animado e seleção por clique ou arraste.
 */
export function InteractiveMap({
  center = DEFAULT_CENTER,
  zoom = 15,
  markerPosition = null,
  markerLabel,
  pulseMarker = true,
  interactivePin = false,
  onPinMove,
  showLocateButton = false,
  onLocateClick,
  isLocating = false,
  locationHint,
  heightClass = 'h-64 sm:h-80',
  className = '',
}: InteractiveMapProps) {
  const { resolvedTheme } = useTheme();
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const onPinMoveRef = useRef(onPinMove);
  const interactivePinRef = useRef(interactivePin);
  const styleThemeRef = useRef<ResolvedTheme>(resolvedTheme);
  const fallbackStageRef = useRef<0 | 1 | 2>(0);

  useEffect(() => {
    onPinMoveRef.current = onPinMove;
  }, [onPinMove]);

  useEffect(() => {
    interactivePinRef.current = interactivePin;
  }, [interactivePin]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    styleThemeRef.current = resolvedTheme;
    fallbackStageRef.current = 0;

    const map = new maplibregl.Map({
      container: el,
      style: getPrimaryStyle(resolvedTheme),
      center: toLngLat(center),
      zoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('error', (ev) => {
      if ((ev as { tile?: unknown }).tile || (ev as { sourceId?: string }).sourceId) return;
      if (fallbackStageRef.current === 0 && styleThemeRef.current === 'light') {
        fallbackStageRef.current = 1;
        map.setStyle(LIGHT_FALLBACK_STYLE);
      } else if (fallbackStageRef.current < 2) {
        fallbackStageRef.current = 2;
        map.setStyle(RASTER_FALLBACK_STYLE);
      }
    });

    map.on('click', (e: maplibregl.MapMouseEvent) => {
      if (interactivePinRef.current) {
        onPinMoveRef.current?.(e.lngLat.lat, e.lngLat.lng);
      }
    });

    const markLoaded = () => setIsMapLoaded(true);
    map.once('load', markLoaded);
    map.once('idle', markLoaded);
    const safetyTimer = window.setTimeout(markLoaded, 4000);

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(el);

    return () => {
      window.clearTimeout(safetyTimer);
      ro.disconnect();
      popupRef.current?.remove();
      popupRef.current = null;
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleThemeRef.current === resolvedTheme) return;

    styleThemeRef.current = resolvedTheme;
    fallbackStageRef.current = 0;
    map.setStyle(getPrimaryStyle(resolvedTheme));
  }, [resolvedTheme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.flyTo({
      center: toLngLat(center),
      zoom,
      duration: 700,
      essential: true,
    });
  }, [center, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!markerPosition) {
      popupRef.current?.remove();
      popupRef.current = null;
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }

    const lngLat = toLngLat(markerPosition);

    if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }

    const marker = new maplibregl.Marker({
      element: createPinElement(pulseMarker, resolvedTheme, markerLabel),
      draggable: interactivePin,
      anchor: 'bottom',
    })
      .setLngLat(lngLat)
      .addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLngLat();
      onPinMoveRef.current?.(pos.lat, pos.lng);
    });

    popupRef.current?.remove();
    popupRef.current = null;

    markerRef.current = marker;
  }, [markerPosition, markerLabel, pulseMarker, interactivePin, resolvedTheme]);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-border bg-surface-subtle ${heightClass} ${className}`}
    >
      <div ref={containerRef} className="h-full w-full" aria-label="Mapa de localização da coleta" />

      {!isMapLoaded && (
        <div
          role="status"
          aria-busy="true"
          className="rt-skeleton absolute inset-0 z-20 flex items-center justify-center transition-opacity duration-300"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-forest shadow-sm backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-emerald" aria-hidden="true" />
            <span>Carregando mapa...</span>
          </span>
        </div>
      )}

      {locationHint && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-[calc(100%-6rem)] rounded-lg border border-border bg-surface/90 px-2.5 py-1 text-xs font-medium text-muted shadow-xs backdrop-blur-sm">
          <span className="block truncate">{locationHint}</span>
        </div>
      )}

      {showLocateButton && onLocateClick && (
        <button
          type="button"
          onClick={onLocateClick}
          disabled={isLocating}
          aria-label="Usar minha localização atual"
          title="Minha localização"
          className="absolute top-3 right-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-surface/95 text-forest shadow-lg backdrop-blur-md transition-colors duration-200 hover:bg-surface-subtle disabled:opacity-60"
        >
          {isLocating ? (
            <Loader2 className="h-4 w-4 animate-spin text-emerald" />
          ) : (
            <Crosshair className="h-4 w-4 text-emerald" />
          )}
        </button>
      )}
    </div>
  );
}



