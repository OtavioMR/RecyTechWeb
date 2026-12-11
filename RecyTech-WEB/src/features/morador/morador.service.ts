import { apiClient } from '@/lib/http';
import type {
  CancelarPedidoPayload,
  CreateEnderecoPayload,
  CreatePedidoPayload,
  DadosUsuario,
  EnderecoUsuario,
  Pedido,
  StatusPedido,
  UpdateEnderecoPayload,
  UpdateProfilePayload,
  Usuario,
} from '@/types/api';

/**
 * Serviços HTTP do Morador (`Role.USUARIO`).
 * Todas as rotas autenticadas operam exclusivamente sobre os recursos do token atual (`/me`, `/enderecos`, `/pedidos`).
 */
export const moradorService = {
  async getMe(): Promise<Usuario> {
    const { data } = await apiClient.get<Usuario>('/usuarios/me');
    return data;
  },

  async updateMe(payload: UpdateProfilePayload): Promise<Usuario> {
    const { data } = await apiClient.patch<Usuario>('/usuarios/me', payload);
    return data;
  },

  async deleteMe(): Promise<void> {
    await apiClient.delete('/usuarios/me');
  },

  async updateDadosContato(payload: { telefone?: string; emailUsuario?: string; senhaAtual?: string }): Promise<DadosUsuario> {
    const { data } = await apiClient.patch<DadosUsuario>('/dados-usuario/me', payload);
    return data;
  },

  async listEnderecos(): Promise<EnderecoUsuario[]> {
    const { data } = await apiClient.get<EnderecoUsuario[]>('/enderecos');
    return data;
  },

  async createEndereco(payload: CreateEnderecoPayload): Promise<EnderecoUsuario> {
    const { data } = await apiClient.post<EnderecoUsuario>('/enderecos', payload);
    return data;
  },

  async updateEndereco(id: number, payload: UpdateEnderecoPayload): Promise<EnderecoUsuario> {
    const { data } = await apiClient.patch<EnderecoUsuario>(`/enderecos/${id}`, payload);
    return data;
  },

  async deleteEndereco(id: number): Promise<void> {
    await apiClient.delete(`/enderecos/${id}`);
  },

  async listMeusPedidos(status?: StatusPedido): Promise<Pedido[]> {
    const { data } = await apiClient.get<Pedido[]>('/pedidos/meus', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async createPedido(payload: CreatePedidoPayload): Promise<Pedido> {
    const { data } = await apiClient.post<Pedido>('/pedidos', payload);
    return data;
  },

  async cancelarPedido(id: number, payload: CancelarPedidoPayload): Promise<Pedido> {
    const { data } = await apiClient.post<Pedido>(`/pedidos/${id}/cancelar`, payload);
    return data;
  },
};
