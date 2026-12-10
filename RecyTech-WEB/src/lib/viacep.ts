import axios from 'axios';

export interface ViaCepAddress {
  logradouro: string;
  bairro: string;
  cidade: string;
  estado: string;
  cep: string;
}

interface ViaCepRawResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

/**
 * Consulta a API pública do ViaCEP para preencher automaticamente
 * logradouro, bairro, cidade e UF a partir de um CEP de 8 dígitos.
 *
 * Falhas de rede ou CEPs não encontrados retornam `null` ou erro descritivo
 * sem impedir o preenchimento manual pelo morador.
 */
export async function fetchAddressByCep(rawCep: string): Promise<ViaCepAddress | null> {
  const digits = rawCep.replace(/\D/g, '');
  if (digits.length !== 8) {
    return null;
  }

  const response = await axios.get<ViaCepRawResponse>(
    `https://viacep.com.br/ws/${digits}/json/`,
    { timeout: 6_000 },
  );

  if (response.data.erro) {
    throw new Error('CEP não encontrado na base dos Correios.');
  }

  return {
    logradouro: response.data.logradouro ?? '',
    bairro: response.data.bairro ?? '',
    cidade: response.data.localidade ?? '',
    estado: (response.data.uf ?? '').toUpperCase(),
    cep: response.data.cep ?? `${digits.slice(0, 5)}-${digits.slice(5)}`,
  };
}
