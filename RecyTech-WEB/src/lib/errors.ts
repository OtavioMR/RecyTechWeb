import axios from 'axios';
import { toast } from 'sonner';

/**
 * Erro normalizado retornado pelas chamadas HTTP à API RecyTech.
 * Centraliza mensagens do NestJS (`string` ou `string[]`), falhas de rede e rate limiting.
 */
export class AppApiError extends Error {
  public readonly status: number;
  public readonly details: string[];
  public readonly isNetworkError: boolean;
  public readonly isRateLimit: boolean;

  constructor(params: {
    status: number;
    message: string;
    details?: string[];
    isNetworkError?: boolean;
    isRateLimit?: boolean;
  }) {
    super(params.message);
    this.name = 'AppApiError';
    this.status = params.status;
    this.details = params.details ?? [];
    this.isNetworkError = Boolean(params.isNetworkError);
    this.isRateLimit = Boolean(params.isRateLimit);
  }
}

interface NestErrorPayload {
  message?: string | string[];
  error?: string;
  statusCode?: number;
}

/**
 * Converte qualquer erro desconhecido (Axios, NestJS ou JavaScript) em `AppApiError`
 * com mensagem amigável em português para exibição segura na interface.
 */
export function parseApiError(error: unknown): AppApiError {
  if (error instanceof AppApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    // Falha de rede ou servidor offline
    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        return new AppApiError({
          status: 0,
          message: 'A requisição demorou mais que o esperado. Tente novamente.',
          isNetworkError: true,
        });
      }

      return new AppApiError({
        status: 0,
        message: 'Sem conexão com o servidor. Verifique se a API está ativa e tente novamente.',
        isNetworkError: true,
      });
    }

    const status = error.response.status;
    const data = error.response.data as NestErrorPayload | undefined;

    if (status === 429) {
      return new AppApiError({
        status: 429,
        message: 'Muitas requisições em sequência. Aguarde alguns segundos e tente novamente.',
        isRateLimit: true,
      });
    }

    if (data?.message) {
      const details = Array.isArray(data.message) ? data.message : [data.message];
      const primary = details[0] ?? 'Não foi possível concluir a operação.';
      return new AppApiError({
        status,
        message: primary,
        details,
      });
    }

    if (status === 401) {
      return new AppApiError({
        status,
        message: 'Sua sessão expirou ou as credenciais são inválidas.',
      });
    }

    if (status === 403) {
      return new AppApiError({
        status,
        message: 'Você não tem permissão para executar esta ação.',
      });
    }

    if (status === 404) {
      return new AppApiError({
        status,
        message: 'O registro solicitado não foi encontrado.',
      });
    }

    if (status >= 500) {
      return new AppApiError({
        status,
        message: 'O servidor enfrentou uma instabilidade interna. Tente novamente em instantes.',
      });
    }

    return new AppApiError({
      status,
      message: 'Erro inesperado ao processar sua solicitação.',
    });
  }

  if (error instanceof Error) {
    return new AppApiError({
      status: 0,
      message: error.message || 'Ocorreu um erro inesperado.',
    });
  }

  return new AppApiError({
    status: 0,
    message: 'Ocorreu um erro inesperado.',
  });
}

/**
 * Indica se o erro é de validação/autorização do cliente (`4xx`, exceto `429`),
 * evitando retentativas automáticas inúteis no TanStack Query.
 */
export function isNonRetryableClientError(error: unknown): boolean {
  const parsed = parseApiError(error);
  return parsed.status >= 400 && parsed.status < 500 && parsed.status !== 429;
}

/**
 * Exibe um toast padronizado de erro usando `sonner`, deduplicando alertas
 * repetidos de rede, `401` e `429` para não poluir a tela.
 */
export function showApiErrorToast(error: unknown, fallbackMessage?: string): AppApiError {
  const parsed = parseApiError(error);
  const msg = parsed.message || fallbackMessage || 'Não foi possível concluir a operação.';

  if (parsed.isNetworkError) {
    toast.error(msg, { id: 'api-network-error' });
  } else if (parsed.isRateLimit) {
    toast.warning(msg, { id: 'api-rate-limit' });
  } else if (parsed.status === 401) {
    toast.error(msg, { id: 'api-unauthorized' });
  } else {
    toast.error(msg);
  }

  return parsed;
}
