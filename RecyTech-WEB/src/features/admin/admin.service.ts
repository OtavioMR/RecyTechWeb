import { adminApiClient } from '@/lib/http';
import type {
  AdminCreateAdminPayload,
  AdminCreateTipoLixoPayload,
  AdminDashboardResponse,
  AdminPermissionsCatalogResponse,
  AdminUpdateAdminPayload,
  AdminUpdateMePayload,
  AdminUpdateTipoLixoPayload,
  AdminUpdateUserPayload,
  Administrador,
  Catador,
  HealthCheckResponse,
  Pedido,
  StatusPedido,
  TipoLixo,
  Usuario,
} from '@/types/api';

/**
 * Serviços HTTP do Portal Administrativo (`/admin/api/*`).
 * Utiliza exclusivamente `adminApiClient` para garantir isolamento de token.
 */
export const adminService = {
  async getHealth(): Promise<HealthCheckResponse> {
    const { data } = await adminApiClient.get<HealthCheckResponse>('/health');
    return data;
  },

  async getMe(): Promise<Administrador> {
    const { data } = await adminApiClient.get<Administrador>('/admin/api/me');
    return data;
  },

  async updateMe(payload: AdminUpdateMePayload): Promise<Administrador> {
    const { data } = await adminApiClient.patch<Administrador>('/admin/api/me', payload);
    return data;
  },

  async getPermissionsCatalog(): Promise<AdminPermissionsCatalogResponse> {
    const { data } = await adminApiClient.get<AdminPermissionsCatalogResponse>(
      '/admin/api/permissoes',
    );
    return data;
  },

  async getDashboard(): Promise<AdminDashboardResponse> {
    const { data } = await adminApiClient.get<AdminDashboardResponse>('/admin/api/dashboard');
    return data;
  },

  async listPedidos(status?: StatusPedido): Promise<Pedido[]> {
    const { data } = await adminApiClient.get<Pedido[]>('/admin/api/pedidos', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async getPedido(id: number): Promise<Pedido> {
    const { data } = await adminApiClient.get<Pedido>(`/admin/api/pedidos/${id}`);
    return data;
  },

  async updatePedidoStatus(
    id: number,
    payload: { status: StatusPedido; motivoCancelamento?: string },
  ): Promise<Pedido> {
    const { data } = await adminApiClient.patch<Pedido>(`/admin/api/pedidos/${id}/status`, payload);
    return data;
  },

  async listUsuarios(busca?: string): Promise<Usuario[]> {
    const { data } = await adminApiClient.get<Usuario[]>('/admin/api/usuarios', {
      params: busca?.trim() ? { busca: busca.trim() } : undefined,
    });
    return data;
  },

  async getUsuario(id: number): Promise<Usuario> {
    const { data } = await adminApiClient.get<Usuario>(`/admin/api/usuarios/${id}`);
    return data;
  },

  async updateUsuario(id: number, payload: AdminUpdateUserPayload): Promise<Usuario> {
    const { data } = await adminApiClient.patch<Usuario>(`/admin/api/usuarios/${id}`, payload);
    return data;
  },

  async removeUsuario(id: number): Promise<void> {
    await adminApiClient.delete(`/admin/api/usuarios/${id}`);
  },

  async listCatadores(busca?: string): Promise<Catador[]> {
    const { data } = await adminApiClient.get<Catador[]>('/admin/api/catadores', {
      params: busca?.trim() ? { busca: busca.trim() } : undefined,
    });
    return data;
  },

  async getCatador(id: number): Promise<Catador> {
    const { data } = await adminApiClient.get<Catador>(`/admin/api/catadores/${id}`);
    return data;
  },

  async updateCatador(id: number, payload: AdminUpdateUserPayload): Promise<Catador> {
    const { data } = await adminApiClient.patch<Catador>(`/admin/api/catadores/${id}`, payload);
    return data;
  },

  async removeCatador(id: number): Promise<void> {
    await adminApiClient.delete(`/admin/api/catadores/${id}`);
  },

  async listTiposLixo(): Promise<TipoLixo[]> {
    const { data } = await adminApiClient.get<TipoLixo[]>('/admin/api/tipos-lixo');
    return data;
  },

  async createTipoLixo(payload: AdminCreateTipoLixoPayload): Promise<TipoLixo> {
    const { data } = await adminApiClient.post<TipoLixo>('/admin/api/tipos-lixo', payload);
    return data;
  },

  async updateTipoLixo(id: number, payload: AdminUpdateTipoLixoPayload): Promise<TipoLixo> {
    const { data } = await adminApiClient.patch<TipoLixo>(`/admin/api/tipos-lixo/${id}`, payload);
    return data;
  },

  async removeTipoLixo(id: number): Promise<void> {
    await adminApiClient.delete(`/admin/api/tipos-lixo/${id}`);
  },

  async listAdmins(): Promise<Administrador[]> {
    const { data } = await adminApiClient.get<Administrador[]>('/admin/api/administradores');
    return data;
  },

  async createAdmin(payload: AdminCreateAdminPayload): Promise<Administrador> {
    const { data } = await adminApiClient.post<Administrador>(
      '/admin/api/administradores',
      payload,
    );
    return data;
  },

  async updateAdmin(id: number, payload: AdminUpdateAdminPayload): Promise<Administrador> {
    const { data } = await adminApiClient.patch<Administrador>(
      `/admin/api/administradores/${id}`,
      payload,
    );
    return data;
  },

  async removeAdmin(id: number): Promise<void> {
    await adminApiClient.delete(`/admin/api/administradores/${id}`);
  },
};
