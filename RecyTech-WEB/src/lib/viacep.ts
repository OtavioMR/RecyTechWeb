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

/**
 * Busca um CEP oficial nos Correios (ViaCEP) a partir de UF, cidade e logradouro.
 * Útil quando um local encontrado pelo nome (ex.: universidade, parque, shopping)
 * não traz o código postal diretamente no OpenStreetMap.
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
    const response = await axios.get<ViaCepRawResponse[]>(
      `https://viacep.com.br/ws/${encodeURIComponent(uf)}/${encodeURIComponent(
        cleanCity,
      )}/${encodeURIComponent(cleanStreet)}/json/`,
      { timeout: 5_000 },
    );

    if (!Array.isArray(response.data) || response.data.length === 0) {
      return null;
    }

    const first = response.data.find((item) => Boolean(item.cep)) ?? response.data[0];
    if (!first?.cep) return null;

    return {
      logradouro: first.logradouro ?? cleanStreet,
      bairro: first.bairro ?? '',
      cidade: first.localidade ?? cleanCity,
      estado: (first.uf ?? uf).toUpperCase(),
      cep: first.cep,
    };
  } catch {
    return null;
  }
}
