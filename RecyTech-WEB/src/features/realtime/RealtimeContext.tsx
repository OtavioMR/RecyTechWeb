import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { io, type Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthContext';
import { catadorService } from '@/features/catador/catador.service';
import { distanceInMeters, getIpLocation } from '@/lib/geocoding';
import { API_BASE_URL, USER_TOKEN_KEY } from '@/lib/http';
import { isRadarSoundEnabled, playNewPickupChime, setRadarSoundEnabled } from '@/lib/sound';
import { Role, type Pedido } from '@/types/api';

export type LocationSource = 'gps' | 'ip' | 'unknown';

interface RealtimeContextValue {
  isConnected: boolean;
  locationSource: LocationSource;
  soundEnabled: boolean;
  toggleSound: () => void;
  retryGps: () => void;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  isConnected: false,
  locationSource: 'unknown',
  soundEnabled: true,
  toggleSound: () => undefined,
  retryGps: () => undefined,
});

function sortDisponiveis(list: Pedido[]): Pedido[] {
  return [...list].sort((a, b) => {
    if (a.distanciaKm != null && b.distanciaKm != null) {
      if (a.distanciaKm !== b.distanciaKm) return a.distanciaKm - b.distanciaKm;
    } else if (a.distanciaKm != null) {
      return -1;
    } else if (b.distanciaKm != null) {
      return 1;
    }
    return new Date(a.criadoEm).getTime() - new Date(b.criadoEm).getTime();
  });
}

/**
 * Provedor WebSocket (`/coletas`) para atualização em tempo real entre Morador e Catador,
 * rastreamento contínuo de localização do Catador (GPS com fallback automático por IP)
 * e alerta sonoro no Radar.
 */
export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const qc = useQueryClient();

  const [isConnected, setIsConnected] = useState(false);
  const [locationSource, setLocationSource] = useState<LocationSource>('unknown');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isRadarSoundEnabled());
  const [gpsRetryNonce, setGpsRetryNonce] = useState(0);

  const socketRef = useRef<Socket | null>(null);
  const lastSentLocationRef = useRef<{
    lat: number;
    lng: number;
    fonte: 'gps' | 'ip';
    at: number;
  } | null>(null);
  const persistedInitialRestRef = useRef(false);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setRadarSoundEnabled(next);
      return next;
    });
  }, []);

  const retryGps = useCallback(() => {
    setGpsRetryNonce((n) => n + 1);
  }, []);

  const sendCatadorLocation = useCallback(
    (lat: number, lng: number, fonte: 'gps' | 'ip', force = false) => {
      const now = Date.now();
      const last = lastSentLocationRef.current;

      if (!force && last) {
        const movedMeters = distanceInMeters({ lat: last.lat, lng: last.lng }, { lat, lng });
        const elapsedMs = now - last.at;
        if (movedMeters < 50 && elapsedMs < 20_000) {
          return;
        }
      }

      lastSentLocationRef.current = { lat, lng, fonte, at: now };
      setLocationSource(fonte);

      socketRef.current?.emit('catador:localizacao', {
        latitude: lat,
        longitude: lng,
        fonte,
      });

      if (!persistedInitialRestRef.current || force) {
        persistedInitialRestRef.current = true;
        void catadorService
          .updateLocalizacao({ latitude: lat, longitude: lng, fonte })
          .catch(() => undefined);
      }
    },
    [],
  );

  useEffect(() => {
    if (!isAuthenticated || !user) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setIsConnected(false);
      setLocationSource('unknown');
      persistedInitialRestRef.current = false;
      lastSentLocationRef.current = null;
      return;
    }

    if (user.role !== Role.USUARIO && user.role !== Role.CATADOR) {
      return;
    }

    const token = localStorage.getItem(USER_TOKEN_KEY);
    if (!token) {
      return;
    }

    const socket = io(`${API_BASE_URL}/coletas`, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      if (lastSentLocationRef.current && user.role === Role.CATADOR) {
        socket.emit('catador:localizacao', {
          latitude: lastSentLocationRef.current.lat,
          longitude: lastSentLocationRef.current.lng,
          fonte: lastSentLocationRef.current.fonte,
        });
      }

      if (user.role === Role.CATADOR) {
        void qc.invalidateQueries({ queryKey: ['catador', 'disponiveis'] });
        void qc.invalidateQueries({ queryKey: ['catador', 'coletas'] });
      } else {
        void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });
      }
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    if (user.role === Role.CATADOR) {
      socket.on('pedido:novo', (novoPedido: Pedido) => {
        let isNewEntry = false;
        qc.setQueryData<Pedido[]>(['catador', 'disponiveis'], (prev) => {
          const current = prev ?? [];
          const exists = current.some((p) => p.id === novoPedido.id);
          isNewEntry = !exists;
          const updated = exists
            ? current.map((p) => (p.id === novoPedido.id ? novoPedido : p))
            : [...current, novoPedido];
          return sortDisponiveis(updated);
        });

        if (isNewEntry) {
          playNewPickupChime();
          const distText =
            novoPedido.distanciaKm != null ? ` • ${novoPedido.distanciaKm.toFixed(1)} km` : '';
          toast.info(`Nova coleta em ${novoPedido.endereco.bairro}${distText}`, {
            description: `${novoPedido.usuario.nomeCompleto} solicitou retirada.`,
          });
        }
      });

      socket.on('pedido:indisponivel', (payload: { pedidoId: number; motivo?: string }) => {
        qc.setQueryData<Pedido[]>(['catador', 'disponiveis'], (prev) =>
          (prev ?? []).filter((p) => p.id !== payload.pedidoId),
        );
      });

      socket.on('pedido:cancelado', (payload: { pedido: Pedido; motivo?: string | null }) => {
        void qc.invalidateQueries({ queryKey: ['catador'] });
        toast.warning(`Coleta #${payload.pedido.id} cancelada pelo morador`, {
          description: payload.motivo || 'O pedido foi encerrado pelo solicitante.',
        });
      });
    }

    if (user.role === Role.USUARIO) {
      socket.on(
        'pedido:atualizado',
        (payload: {
          pedido: Pedido;
          evento:
            | 'aceito'
            | 'a_caminho'
            | 'em_coleta'
            | 'concluido'
            | 'desistencia'
            | 'cancelado_catador';
        }) => {
          void qc.invalidateQueries({ queryKey: ['morador', 'pedidos'] });

          const nomeCatador = payload.pedido.catador?.nomeCompleto ?? 'Um catador';
          switch (payload.evento) {
            case 'aceito':
              toast.success(`${nomeCatador} aceitou sua coleta #${payload.pedido.id}!`);
              break;
            case 'a_caminho':
              toast.info(`${nomeCatador} iniciou o deslocamento até você!`);
              break;
            case 'em_coleta':
              toast.info(`${nomeCatador} chegou ao local para a coleta.`);
              break;
            case 'concluido':
              toast.success(`Coleta #${payload.pedido.id} concluída com sucesso!`);
              break;
            case 'desistencia':
              toast.warning(
                `O catador precisou desistir. Sua coleta #${payload.pedido.id} voltou para o radar.`,
              );
              break;
            case 'cancelado_catador':
              toast.error(`Coleta #${payload.pedido.id} cancelada pelo catador`, {
                description: payload.pedido.motivoCancelamento ?? undefined,
              });
              break;
          }
        },
      );
    }

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id, user?.role, qc]);

  // Rastreamento contínuo de localização do Catador (GPS prioritário, IP como fallback)
  useEffect(() => {
    if (!isAuthenticated || user?.role !== Role.CATADOR) {
      return;
    }

    let cancelled = false;
    let watchId: number | null = null;

    const fallbackToIp = async () => {
      try {
        const ipLoc = await getIpLocation();
        if (cancelled) return;
        sendCatadorLocation(ipLoc.lat, ipLoc.lng, 'ip', true);
      } catch {
        // Sem GPS nem IP disponível no momento
      }
    };

    if (!navigator.geolocation) {
      void fallbackToIp();
      return () => {
        cancelled = true;
      };
    }

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        const { latitude, longitude } = pos.coords;
        sendCatadorLocation(latitude, longitude, 'gps', lastSentLocationRef.current === null);
      },
      () => {
        if (cancelled) return;
        if (lastSentLocationRef.current === null || locationSource !== 'gps') {
          void fallbackToIp();
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 15_000,
      },
    );

    return () => {
      cancelled = true;
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id, user?.role, gpsRetryNonce, sendCatadorLocation]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      isConnected,
      locationSource,
      soundEnabled,
      toggleSound,
      retryGps,
    }),
    [isConnected, locationSource, soundEnabled, toggleSound, retryGps],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
