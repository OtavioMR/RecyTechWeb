import { useQuery, useQueryClient } from '@tanstack/react-query';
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
import { authService } from '@/features/auth/auth.service';
import { catadorService } from '@/features/catador/catador.service';
import { distanceInMeters, getIpLocation } from '@/lib/geocoding';
import { API_BASE_URL, USER_TOKEN_KEY } from '@/lib/http';
import { isRadarSoundEnabled, playNewPickupChime, setRadarSoundEnabled } from '@/lib/sound';
import { Role, StatusPedido, type Pedido } from '@/types/api';

const CATADOR_DISPONIVEL_KEY = 'recytech_catador_disponivel';
const ACTIVE_PICKUP_STATUSES = new Set<StatusPedido>([
  StatusPedido.ACEITO,
  StatusPedido.A_CAMINHO,
  StatusPedido.EM_COLETA,
]);

function readDisponivel(): boolean {
  try {
    return localStorage.getItem(CATADOR_DISPONIVEL_KEY) === 'true';
  } catch {
    return false;
  }
}

export type LocationSource = 'gps' | 'ip' | 'unknown';
export type ConnectionStatus = 'connected' | 'connecting' | 'offline';

interface RealtimeContextValue {
  isConnected: boolean;
  connectionStatus: ConnectionStatus;
  locationSource: LocationSource;
  soundEnabled: boolean;
  toggleSound: () => void;
  retryGps: () => void;
  disponivel: boolean;
  setDisponivel: (value: boolean) => void;
  hasActivePickup: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue>({
  isConnected: false,
  connectionStatus: 'offline',
  locationSource: 'unknown',
  soundEnabled: true,
  toggleSound: () => undefined,
  retryGps: () => undefined,
  disponivel: false,
  setDisponivel: () => undefined,
  hasActivePickup: false,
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
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('offline');
  const [locationSource, setLocationSource] = useState<LocationSource>('unknown');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isRadarSoundEnabled());
  const [gpsRetryNonce, setGpsRetryNonce] = useState(0);
  const [disponivel, setDisponivelState] = useState<boolean>(() => readDisponivel());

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

  const setDisponivel = useCallback((value: boolean) => {
    setDisponivelState(value);
    try {
      localStorage.setItem(CATADOR_DISPONIVEL_KEY, String(value));
    } catch {
      // ignora erro de armazenamento
    }
  }, []);

  const isCatador = isAuthenticated && user?.role === Role.CATADOR;
  const minhasColetasQuery = useQuery({
    queryKey: ['catador', 'coletas'],
    queryFn: () => catadorService.listMinhasColetas(),
    enabled: isCatador,
  });
  const hasActivePickup =
    minhasColetasQuery.data?.some((p) => ACTIVE_PICKUP_STATUSES.has(p.status)) ?? false;
  const shouldTrack = disponivel || hasActivePickup;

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
      setConnectionStatus('offline');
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
      // Função: reavaliada a cada (re)conexão, usando sempre o token atual do storage.
      auth: (cb) => cb({ token: localStorage.getItem(USER_TOKEN_KEY) }),
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
    });

    socketRef.current = socket;
    setConnectionStatus('connecting');

    let disposed = false;
    let revalidating = false;
    let retryAttempts = 0;
    let retryTimer: number | null = null;

    // Revalida a sessão (GET /auth/me) e reconecta se ainda válida. Em 401/403 o interceptor
    // HTTP limpa o token e o AuthProvider derruba a sessão (efeito acima desconecta o socket).
    const revalidateAndReconnect = async () => {
      if (disposed || revalidating || socket.connected) return;
      revalidating = true;
      try {
        await authService.getMe();
        if (disposed || socket.connected) return;
        if (localStorage.getItem(USER_TOKEN_KEY)) {
          socket.connect();
        }
      } catch {
        // 401/403 já tratados pelo interceptor; em falha de rede/5xx tenta de novo com backoff.
        if (!disposed && localStorage.getItem(USER_TOKEN_KEY) && retryAttempts < 8) {
          retryAttempts += 1;
          const delay = Math.min(30_000, 2_000 * 2 ** retryAttempts);
          retryTimer = window.setTimeout(() => {
            retryTimer = null;
            void revalidateAndReconnect();
          }, delay);
        }
      } finally {
        revalidating = false;
      }
    };

    socket.on('connect', () => {
      retryAttempts = 0;
      setIsConnected(true);
      setConnectionStatus('connected');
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

    socket.on('disconnect', (reason) => {
      setIsConnected(false);
      // 'io server disconnect': o servidor encerrou; o cliente NÃO reconecta sozinho.
      if (reason === 'io server disconnect') {
        setConnectionStatus('connecting');
        void revalidateAndReconnect();
      } else if (reason === 'io client disconnect') {
        setConnectionStatus('offline');
      } else {
        setConnectionStatus('connecting');
      }
    });

    socket.on('connect_error', () => {
      setIsConnected(false);
      // Se o socket.io desistiu de reconectar (ex.: rejeição no handshake), revalida a sessão.
      if (!socket.active) {
        setConnectionStatus('offline');
        void revalidateAndReconnect();
      } else {
        setConnectionStatus('connecting');
      }
    });

    // Outra aba trocou o token: reconecta o socket com as novas credenciais (REC-24).
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== USER_TOKEN_KEY) return;
      if (!localStorage.getItem(USER_TOKEN_KEY)) return; // logout: o AuthProvider derruba a sessão
      socket.disconnect();
      socket.connect();
    };
    window.addEventListener('storage', handleStorage);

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
            description: `${novoPedido.usuario?.nomeCompleto ?? 'Um morador'} solicitou retirada.`,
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
      disposed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      window.removeEventListener('storage', handleStorage);
      socket.disconnect();
      socketRef.current = null;
      setIsConnected(false);
      setConnectionStatus('offline');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id, user?.role, qc]);

  // Rastreamento contínuo de localização do Catador (GPS prioritário, IP como fallback)
  useEffect(() => {
    if (!isAuthenticated || user?.role !== Role.CATADOR) {
      return;
    }

    // Sem disponibilidade explicita nem coleta ativa: nao rastreia (watch encerrado pelo cleanup).
    if (!shouldTrack) {
      setLocationSource('unknown');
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
  }, [isAuthenticated, user?.id, user?.role, gpsRetryNonce, sendCatadorLocation, shouldTrack]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      isConnected,
      connectionStatus,
      locationSource,
      soundEnabled,
      toggleSound,
      retryGps,
      disponivel,
      setDisponivel,
      hasActivePickup,
    }),
    [
      isConnected,
      connectionStatus,
      locationSource,
      soundEnabled,
      toggleSound,
      retryGps,
      disponivel,
      setDisponivel,
      hasActivePickup,
    ],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useRealtime(): RealtimeContextValue {
  return useContext(RealtimeContext);
}
