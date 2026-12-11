import { apiClient } from '@/lib/http';
import { AppApiError } from '@/lib/errors';

export interface ViaCepAddress {
  logradouro: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
}

/**
 * Consulta de CEP (Correios/ViaCEP) para preencher logradouro, bairro, cidade e UF.
 * REC-27: a chamada passa pelo backend; o navegador não contata o ViaCEP.
 *
 * Falhas de rede ou CEPs não encontrados retornam `null` ou erro descritivo
 * sem impedir o preenchimento manual pelo morador.
 */
export async function fetchAddressByCep(rawCep: string): Promise<ViaCepAddress | null> {
  const digits = rawCep.replace(/\D/g, '');
  if (digits.length !== 8) {
    return null;
  }

  try {
    const { data } = await apiClient.get<ViaCepAddress>(`/geocoding/cep/${digits}`);
    return data;
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) {
      throw new Error('CEP não encontrado na base dos Correios.');
    }
    throw error;
  }
}

/**
 * Busca um CEP oficial nos Correios a partir de UF, cidade e logradouro (via backend).
 * Útil quando um local encontrado pelo nome não traz o código postal no OpenStreetMap.
 */
export async function fetchAddressByStreet(
  estado: string,
  cidade: string,
  logradouro: string,
): Promise<ViaCepAddress | null> {
  const uf = estado.trim().toUpperCase();
  const cleanCity = cidade.trim();
  const cleanStreet = logradouro.replace(/\(.*?\)/g, '').trim();

  if (uf.length !== 2 || cleanCity.length < 3 || cleanStreet.length < 3) {
    return null;
  }

  try {
    const { data } = await apiClient.get<{ endereco: ViaCepAddress | null }>(
      '/geocoding/cep-by-street',
      { params: { estado: uf, cidade: cleanCity, logradouro: cleanStreet } },
    );
    return data?.endereco ?? null;
  } catch {
    return null;
  }
}
