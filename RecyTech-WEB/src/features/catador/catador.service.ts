import { apiClient } from '@/lib/http';
import type {
  Catador,
  CreateVeiculoPayload,
  DadosCatador,
  Pedido,
  StatusPedido,
  UpdateProfilePayload,
  UpdateStatusPedidoPayload,
  UpdateVeiculoPayload,
  VeiculoCatador,
} from '@/types/api';

/**
 * Serviços HTTP do Catador (`Role.CATADOR`).
 * Cobre prontidão (telefone + veículos), radar de coletas disponíveis e máquina de estados.
 */
export const catadorService = {
  async getMe(): Promise<Catador> {
    const { data } = await apiClient.get<Catador>('/catadores/me');
    return data;
  },

  async updateMe(payload: UpdateProfilePayload): Promise<Catador> {
    const { data } = await apiClient.patch<Catador>('/catadores/me', payload);
    return data;
  },

  async updateLocalizacao(payload: {
    latitude: number;
    longitude: number;
    fonte?: 'gps' | 'ip';
  }): Promise<{
    latitude: number;
    longitude: number;
    localizacaoFonte: 'gps' | 'ip';
    localizacaoAtualizadaEm: string;
  }> {
    const { data } = await apiClient.patch('/catadores/me/localizacao', payload);
    return data;
  },

  async deleteMe(): Promise<void> {
    await apiClient.delete('/catadores/me');
  },

  async updateDadosContato(payload: { telefone?: string; email?: string; senhaAtual?: string }): Promise<DadosCatador> {
    const { data } = await apiClient.patch<DadosCatador>('/dados-catador/me', payload);
    return data;
  },

  async listVeiculos(): Promise<VeiculoCatador[]> {
    const { data } = await apiClient.get<VeiculoCatador[]>('/veiculos');
    return data;
  },

  async createVeiculo(payload: CreateVeiculoPayload): Promise<VeiculoCatador> {
    const { data } = await apiClient.post<VeiculoCatador>('/veiculos', payload);
    return data;
  },

  async updateVeiculo(id: number, payload: UpdateVeiculoPayload): Promise<VeiculoCatador> {
    const { data } = await apiClient.patch<VeiculoCatador>(`/veiculos/${id}`, payload);
    return data;
  },

  async deleteVeiculo(id: number): Promise<void> {
    await apiClient.delete(`/veiculos/${id}`);
  },

  async listDisponiveis(): Promise<Pedido[]> {
    const { data } = await apiClient.get<Pedido[]>('/pedidos/disponiveis');
    return data;
  },

  async listMinhasColetas(status?: StatusPedido): Promise<Pedido[]> {
    const { data } = await apiClient.get<Pedido[]>('/pedidos/meus', {
      params: status ? { status } : undefined,
    });
    return data;
  },

  async aceitarPedido(id: number): Promise<Pedido> {
    const { data } = await apiClient.post<Pedido>(`/pedidos/${id}/aceitar`);
    return data;
  },

  async recusarPedido(id: number): Promise<{ message: string }> {
    const { data } = await apiClient.post<{ message: string }>(`/pedidos/${id}/recusar`);
    return data;
  },

  async atualizarStatus(id: number, payload: UpdateStatusPedidoPayload): Promise<Pedido> {
    const { data } = await apiClient.patch<Pedido>(`/pedidos/${id}/status`, payload);
    return data;
  },
};
