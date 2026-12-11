import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';

/** Canal de contato do responsável (definido na build; sem valor inventado no código). */
const CONTATO = (import.meta.env.VITE_PRIVACY_CONTACT as string | undefined)?.trim();

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold text-forest">{title}</h2>
      <div className="mt-2 space-y-3 text-base leading-relaxed text-ink">{children}</div>
    </section>
  );
}

/**
 * Política de Privacidade. O texto descreve o comportamento efetivamente implementado
 * (REC-27: geocodificação intermediada pelo backend). Qualquer mudança em provedores,
 * dados coletados ou prazos deve atualizar esta página e a data abaixo.
 */
export function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/" className="inline-block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald/40">
        <BrandMark />
      </Link>
      <h1 className="mt-8 font-display text-3xl font-bold text-forest">Política de Privacidade</h1>
      <p className="mt-2 text-sm text-muted">Última atualização: 11/12/2026 · versão em revisão jurídica</p>

      <Section title="1. Quem somos e como falar conosco">
        <p>
          A RecyTech conecta moradores a catadores parceiros para coleta de materiais recicláveis.
          {CONTATO
            ? ` Dúvidas e pedidos sobre seus dados: ${CONTATO}.`
            : ' O canal de contato do responsável pelo tratamento de dados será informado aqui antes da publicação em produção.'}
        </p>
      </Section>

      <Section title="2. Dados que tratamos">
        <ul className="list-disc space-y-1 pl-5">
          <li>Conta: nome, e-mail e senha (armazenada apenas como hash). Não pedimos CPF para o cadastro.</li>
          <li>
            Endereços de coleta do morador (logradouro, número, bairro, cidade, UF, CEP e, quando disponíveis,
            latitude/longitude) e o endereço usado em cada pedido.
          </li>
          <li>
            Localização do catador: enviada somente quando ele se marca como disponível ou está em uma coleta
            ativa; a última posição conhecida e a data dela ficam salvas para o despacho e o acompanhamento.
          </li>
          <li>
            Sessão: cookies HttpOnly de autenticação e um registro de sessão no servidor (sem IP nem
            navegador). No seu dispositivo guardamos apenas preferências locais (tema, som do radar, indicador
            de sessão ativa e disponibilidade do catador).
          </li>
        </ul>
      </Section>

      <Section title="3. Localização e geocodificação (como funciona)">
        <p>
          Seu navegador <strong>não</strong> se comunica diretamente com serviços externos de mapas de endereço,
          CEP ou localização por IP. Quando você busca um endereço, preenche pelo CEP, usa o GPS para
          preencher um endereço ou o sistema precisa das coordenadas de um endereço, o aplicativo envia o pedido
          à API da RecyTech, que consulta os provedores abaixo e devolve só o resultado.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Nominatim / OpenStreetMap</strong> e <strong>Photon (Komoot)</strong>: recebem o texto
            buscado, o endereço ou as coordenadas a converter.
          </li>
          <li>
            <strong>ViaCEP</strong>: recebe o CEP, ou UF, cidade e logradouro, para obter o CEP/endereço oficial.
          </li>
          <li>
            <strong>ipwho.is</strong> e <strong>get.geojs.io</strong>: usados para estimar a região aproximada
            quando o GPS não está disponível; recebem o endereço IP do seu acesso, repassado pelo servidor da
            RecyTech. Endereços IP privados ou locais não são enviados.
          </li>
        </ul>
        <p>
          Esses provedores veem o IP do <em>servidor</em> da RecyTech (e, no caso dos dois últimos, o IP do seu
          acesso), não o seu navegador, cookies ou conta. Eles têm políticas próprias de privacidade e de uso.
          Para esse fim, a RecyTech não grava em banco de dados as consultas de busca, coordenadas ou endereços
          consultados e não os registra em logs; ficam em memória apenas o tempo necessário para responder
          e contabilizar limites de uso por conta e por IP. As respostas não são guardadas em cache pelo
          servidor. Os endereços que <em>você</em> decide salvar ou usar em um pedido são armazenados conforme a
          seção 2.
        </p>
        <p>
          O GPS só é lido pelo navegador com a sua permissão e você pode negá-la: nesse caso, busque o endereço
          ou toque no mapa.
        </p>
      </Section>

      <Section title="4. Serviços carregados pelo navegador">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Mapas</strong>: o mapa carrega estilos e imagens de CARTO (basemaps.cartocdn.com),
            OpenFreeMap (tiles.openfreemap.org) e, como alternativa, OpenStreetMap (tile.openstreetmap.org). Esses
            serviços recebem seu IP e a região do mapa exibida.
          </li>
          <li>
            <strong>Fontes</strong>: o site carrega fontes do Google Fonts (fonts.googleapis.com e
            fonts.gstatic.com), que recebem seu IP.
          </li>
        </ul>
      </Section>

      <Section title="5. Seus direitos (LGPD)">
        <p>
          Você pode solicitar confirmação do tratamento, acesso, correção, eliminação, portabilidade e
          informações sobre compartilhamento, além de revogar consentimentos, conforme a Lei nº 13.709/2018.
          Parte disso pode ser feita no próprio perfil; o restante, pelo canal de contato da seção 1.
        </p>
      </Section>

      <Section title="6. Retenção e segurança">
        <p>
          Mantemos os dados enquanto a conta existir e pelo prazo necessário a obrigações legais; os prazos
          específicos serão definidos pelo responsável pelo tratamento. Usamos HTTPS, cookies HttpOnly,
          limitação de requisições e controle de acesso por perfil. Nenhum sistema é totalmente imune a falhas.
        </p>
      </Section>

      <Section title="7. Alterações">
        <p>Mudanças relevantes, como novos provedores de localização, serão refletidas nesta página.</p>
      </Section>
    </main>
  );
}
