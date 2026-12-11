import { adminApiClient, apiClient } from '@/lib/http';
import type {
  AuthenticatedUser,
  LoginAdminResponse,
  LoginCatadorResponse,
  LoginPayload,
  LoginUsuarioResponse,
  RegisterPayload,
  TipoLixo,
} from '@/types/api';

/**
 * Serviços de autenticação e recursos públicos da RecyTech.
 * Mantém chamadas de Morador/Catador em `apiClient` e Admin em `adminApiClient`.
 */
export const authService = {
  async loginUsuario(payload: LoginPayload): Promise<LoginUsuarioResponse> {
    const { data } = await apiClient.post<LoginUsuarioResponse>('/auth/login/usuario', payload);
    return data;
  },

  async loginCatador(payload: LoginPayload): Promise<LoginCatadorResponse> {
    const { data } = await apiClient.post<LoginCatadorResponse>('/auth/login/catador', payload);
    return data;
  },

  async registerUsuario(payload: RegisterPayload) {
    const { data } = await apiClient.post('/usuarios', payload);
    return data;
  },

  async registerCatador(payload: RegisterPayload) {
    const { data } = await apiClient.post('/catadores', payload);
    return data;
  },

  async getMe(options?: { signal?: AbortSignal }): Promise<AuthenticatedUser> {
    const { data } = await apiClient.get<AuthenticatedUser>('/auth/me', { signal: options?.signal });
    return data;
  },

  async listTiposLixoAtivos(): Promise<TipoLixo[]> {
    const { data } = await apiClient.get<TipoLixo[]>('/tipos-lixo');
    return data;
  },

  async loginAdmin(payload: LoginPayload): Promise<LoginAdminResponse> {
    const { data } = await adminApiClient.post<LoginAdminResponse>('/auth/login/admin', payload);
    return data;
  },

  /**
   * Revoga o token no servidor (`POST /auth/logout`). Fire-and-forget: o token é passado
   * explicitamente porque a sessão local já foi limpa quando esta chamada é feita.
   */
  async logout(token: string, scope: 'user' | 'admin'): Promise<void> {
    const client = scope === 'admin' ? adminApiClient : apiClient;
    try {
      await client.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } });
    } catch {
      // Falha de rede/401 (token já expirado ou revogado): a sessão local já foi encerrada.
    }
  },

  async getAdminMe(options?: { signal?: AbortSignal }): Promise<AuthenticatedUser> {
    const { data } = await adminApiClient.get<AuthenticatedUser>('/auth/me', {
      signal: options?.signal,
    });
    return data;
  },
};
