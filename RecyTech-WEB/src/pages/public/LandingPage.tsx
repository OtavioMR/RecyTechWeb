import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Home, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import catadorFlowImg from '@/assets/images/catador-flow.jpg';
import heroUrbanImg from '@/assets/images/hero-urban-recycling.jpg';
import moradorFlowImg from '@/assets/images/morador-flow.jpg';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { BrandMark } from '@/components/shared/BrandMark';
import { MaterialIcon } from '@/components/shared/MaterialIcon';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { authService } from '@/features/auth/auth.service';
import type { TipoLixo } from '@/types/api';

const FALLBACK_MATERIAIS: TipoLixo[] = [
  { id: 1, nome: 'Plástico', descricao: 'Garrafas PET, embalagens, potes e sacolas limpas', ativo: true },
  { id: 2, nome: 'Papel e Papelão', descricao: 'Caixas, jornais, revistas e folhas secas', ativo: true },
  { id: 3, nome: 'Vidro', descricao: 'Garrafas, potes de conserva e frascos inteiros', ativo: true },
  { id: 4, nome: 'Metal e Alumínio', descricao: 'Latinhas de refrigerante, tampas e sucatas metálicas', ativo: true },
  { id: 5, nome: 'Eletrônicos', descricao: 'Cabos, placas, celulares antigos e pequenos aparelhos', ativo: true },
  { id: 6, nome: 'Óleo de Cozinha', descricao: 'Óleo vegetal usado armazenado em garrafa PET fechada', ativo: true },
];

type AudienceTab = 'morador' | 'catador';

/**
 * Página inicial pública da RecyTech.
 * Apresenta a proposta da plataforma com abertura em largura total, alternância clara
 * entre Morador e Catador e listagem dinâmica dos materiais aceitos.
 */
export function LandingPage() {
  const [audience, setAudience] = useState<AudienceTab>('morador');

  const { data: tiposLixo } = useQuery({
    queryKey: ['public', 'tipos-lixo'],
    queryFn: authService.listTiposLixoAtivos,
    staleTime: 60_000,
    retry: false,
  });

  const materiais = tiposLixo && tiposLixo.length > 0 ? tiposLixo : FALLBACK_MATERIAIS;

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      <PublicHeader />

      <main>
        {/* Abertura em largura total sangrando até y = 0 */}
        <section className="relative flex min-h-[86dvh] items-center overflow-hidden pt-20 pb-20 sm:min-h-[90dvh]">
          <img
            src={heroUrbanImg}
            alt="Veículo elétrico urbano coletando recicláveis separados em rua arborizada"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#F4F7F5]/92 via-[#F4F7F5]/72 to-[#F4F7F5]/20 lg:bg-gradient-to-r lg:from-[#F4F7F5]/95 lg:via-[#F4F7F5]/75 lg:to-transparent"
          />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <h1 className="font-display text-[clamp(2.75rem,6.5vw,5.25rem)] font-extrabold leading-[0.96] tracking-tight text-forest">
                Reciclagem sob demanda na porta de casa
              </h1>
              <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-forest/90 sm:text-lg">
                Conectamos moradores com recicláveis separados a catadores parceiros da região, com
                acompanhamento em tempo real até a retirada.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Link to="/cadastro/morador">
                  <Button size="lg" variant="primary" rightIcon={<ArrowRight className="h-4 w-4" />}>
                    Solicitar primeira coleta
                  </Button>
                </Link>
                <Link
                  to="/cadastro/catador"
                  className="text-base font-semibold text-forest underline decoration-forest/35 underline-offset-4 transition-colors duration-200 hover:text-emerald hover:decoration-emerald"
                >
                  Sou catador parceiro
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Seletor de jornada: Morador vs Catador */}
        <section id="perfis" className="border-t border-border bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold text-forest sm:text-3xl">
                  Duas jornadas integradas na mesma plataforma
                </h2>
                <p className="mt-2 max-w-[60ch] text-base text-muted">
                  Alterne para ver como o aplicativo organiza a rotina de quem descarta e de quem coleta.
                </p>
              </div>

              <SegmentedControl<AudienceTab>
                ariaLabel="Escolher perfil da plataforma"
                value={audience}
                onChange={setAudience}
                options={[
                  { value: 'morador', label: 'Para moradores', icon: <Home className="h-4 w-4" /> },
                  { value: 'catador', label: 'Para catadores', icon: <Truck className="h-4 w-4" /> },
                ]}
              />
            </div>

            <div className="mt-10 grid items-center gap-10 lg:grid-cols-12">
              <div className="overflow-hidden rounded-2xl bg-surface-subtle lg:col-span-6">
                <img
                  src={audience === 'morador' ? moradorFlowImg : catadorFlowImg}
                  alt={
                    audience === 'morador'
                      ? 'Entrada residencial organizada com cestos de papelão, vidro e plástico separados'
                      : 'Catador parceiro carregando papelão e alumínio em veículo utilitário urbano'
                  }
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>

              <div className="lg:col-span-6">
                {audience === 'morador' ? (
                  <div>
                    <h3 className="font-display text-2xl font-bold text-forest">
                      Chame um catador sem sair do endereço
                    </h3>
                    <p className="mt-3 max-w-[55ch] text-base leading-relaxed text-muted">
                      Selecione os materiais separados em casa, estime o volume de cada item e acompanhe
                      cada etapa da retirada pelo celular.
                    </p>
                    <ul className="mt-6 space-y-3 border-t border-border pt-6 text-base text-ink">
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald" />
                        <span>Pedido rápido em tela única com preenchimento automático via CEP</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald" />
                        <span>Linha do tempo ao vivo: solicitado, aceito, a caminho e concluído</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald" />
                        <span>Sem exigência de CPF para cadastro, respeitando sua privacidade</span>
                      </li>
                    </ul>
                    <div className="mt-8">
                      <Link to="/cadastro/morador">
                        <Button variant="primary" size="lg">
                          Criar conta de morador
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h3 className="font-display text-2xl font-bold text-forest">
                      Receba chamadas reais na sua rota diária
                    </h3>
                    <p className="mt-3 max-w-[55ch] text-base leading-relaxed text-muted">
                      Veja os pedidos pendentes com bairro, volume estimado e instruções de retirada antes
                      de aceitar com um toque.
                    </p>
                    <ul className="mt-6 space-y-3 border-t border-border pt-6 text-base text-ink">
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-teal" />
                        <span>Aceite exclusivo garantido sem disputa duplicada pelo mesmo pedido</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-teal" />
                        <span>Atalho direto para abrir a rota no Google Maps ou no Waze</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-teal" />
                        <span>Gestão completa dos seus veículos e histórico de coletas concluídas</span>
                      </li>
                    </ul>
                    <div className="mt-8">
                      <Link to="/cadastro/catador">
                        <Button variant="teal" size="lg">
                          Cadastrar como catador
                        </Button>
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="border-t border-border bg-canvas py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold text-forest sm:text-3xl">
              Como a coleta acontece
            </h2>
            <p className="mt-2 max-w-[58ch] text-base text-muted">
              Um fluxo direto pensado para funcionar rápido tanto em casa quanto na rua.
            </p>

            <div className="mt-10 grid divide-y divide-border rounded-2xl border border-border bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
              <div className="p-7">
                <span className="font-display text-sm font-semibold text-emerald tabular-nums">
                  Etapa 1
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Separe e solicite em segundos
                </h3>
                <p className="mt-2 text-base leading-relaxed text-muted">
                  Marque os materiais disponíveis, escolha entre pouco, médio ou muito e informe o
                  endereço de retirada.
                </p>
              </div>
              <div className="p-7">
                <span className="font-display text-sm font-semibold text-emerald tabular-nums">
                  Etapa 2
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Catador parceiro assume a rota
                </h3>
                <p className="mt-2 text-base leading-relaxed text-muted">
                  O pedido entra no radar de catadores habilitados com veículo e telefone verificados,
                  evitando atrasos ou reservas duplicadas.
                </p>
              </div>
              <div className="p-7">
                <span className="font-display text-sm font-semibold text-emerald tabular-nums">
                  Etapa 3
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Acompanhe até a conclusão
                </h3>
                <p className="mt-2 text-base leading-relaxed text-muted">
                  Morador e catador acompanham em tempo real cada mudança de status, da saída até a
                  entrega concluída.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Materiais aceitos (carregados dinamicamente de GET /tipos-lixo) */}
        <section id="materiais" className="border-t border-border bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold text-forest sm:text-3xl">
              Materiais recicláveis aceitos
            </h2>
            <p className="mt-2 max-w-[60ch] text-base text-muted">
              Lista sincronizada diretamente com as categorias ativas da plataforma.
            </p>

            <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
              {materiais.map((item) => (
                <article key={item.id} className="flex items-start gap-4 bg-surface p-6">
                  <MaterialIcon name={item.nome} />
                  <div>
                    <h3 className="font-display text-base font-semibold text-forest">
                      {item.nome}
                    </h3>
                    <p className="mt-1 text-base leading-relaxed text-muted">
                      {item.descricao || 'Material reciclável aceito para coleta programada.'}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Faixa final de conversão */}
        <section className="bg-forest py-16 text-white sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Pronto para agendar ou coletar hoje?
              </h2>
              <p className="mt-2 max-w-[54ch] text-base text-white/80">
                Crie sua conta gratuitamente ou acesse seu painel para acompanhar coletas em andamento.
              </p>
            </div>
            <Link to="/entrar">
              <Button
                variant="outline"
                size="lg"
                className="border-transparent bg-surface text-forest hover:bg-surface-subtle"
              >
                Acessar minha conta
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-canvas py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <BrandMark subtitle="Coleta seletiva urbana" />
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted">
            <Link to="/entrar?perfil=morador" className="hover:text-forest">
              Entrar como morador
            </Link>
            <Link to="/entrar?perfil=catador" className="hover:text-forest">
              Entrar como catador
            </Link>
            <Link to="/admin/login" className="hover:text-forest">
              Painel administrativo
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
