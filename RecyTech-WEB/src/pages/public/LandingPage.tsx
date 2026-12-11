import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Home, MapPin, Recycle, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import catadorFlowImg from '@/assets/images/catador-flow.jpg';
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
 * Página inicial pública da RecyTech:
 * - Abre com a Logo Oficial do carro RecyTech em destaque;
 * - Separa claramente as jornadas de Morador e Catador (Entrar ou Cadastrar);
 * - Apresenta as 4 etapas estilo Uber/99 e os materiais aceitos.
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
        {/* Abertura com Logo Oficial e Escolha Clara entre Morador e Catador */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-surface via-canvas to-canvas py-12 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[42rem] -translate-x-1/2 rounded-full bg-emerald/10 blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="flex justify-center">
                <BrandMark size="hero" />
              </div>

              <h1 className="mt-6 font-display text-[clamp(2.25rem,5.5vw,4rem)] font-extrabold leading-[1.02] tracking-tight text-forest">
                Conectando pessoas à reciclagem na porta de casa
              </h1>
              <p className="mx-auto mt-4 max-w-[56ch] text-base leading-relaxed text-muted sm:text-lg">
                Marque seu local no mapa, escolha os materiais separados e acompanhe o catador em
                tempo real até a retirada.
              </p>
            </div>

            {/* Cartões de Entrada Imediata: Morador vs Catador */}
            <div className="mx-auto mt-10 grid max-w-4xl gap-5 md:grid-cols-2">
              <article className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs transition-colors duration-200 hover:border-emerald/50 sm:p-7">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-status-progress-bg text-emerald">
                    <Home className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold text-forest">
                    Sou Morador
                  </h2>
                  <p className="mt-2 text-base text-muted">
                    Tem recicláveis em casa? Peça uma coleta em 4 etapas simples com mapa e
                    endereços favoritos.
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Link to="/cadastro/morador">
                    <Button
                      variant="primary"
                      size="lg"
                      fullWidth
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Solicitar coleta (Criar conta)
                    </Button>
                  </Link>
                  <Link to="/entrar?perfil=morador">
                    <Button variant="outline" size="md" fullWidth>
                      Já tenho conta de morador — Entrar
                    </Button>
                  </Link>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 shadow-xs transition-colors duration-200 hover:border-teal/50 sm:p-7">
                <div>
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-status-active-bg text-teal">
                    <Truck className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 font-display text-xl font-bold text-forest">
                    Sou Catador Parceiro
                  </h2>
                  <p className="mt-2 text-base text-muted">
                    Receba solicitações reais na sua rota com endereço, volume estimado e atalho de
                    navegação.
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <Link to="/cadastro/catador">
                    <Button
                      variant="teal"
                      size="lg"
                      fullWidth
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Cadastrar como catador
                    </Button>
                  </Link>
                  <Link to="/entrar?perfil=catador">
                    <Button variant="outline" size="md" fullWidth>
                      Já tenho conta de catador — Entrar
                    </Button>
                  </Link>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Seletor de jornada: Morador vs Catador */}
        <section id="perfis" className="bg-surface py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <h2 className="font-display text-2xl font-bold text-forest sm:text-3xl">
                  Duas jornadas integradas na mesma plataforma
                </h2>
                <p className="mt-2 max-w-[60ch] text-base text-muted">
                  Alterne para ver como o aplicativo organiza a rotina de quem descarta e de quem
                  coleta.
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
              <div className="overflow-hidden rounded-2xl border border-border bg-surface-subtle lg:col-span-6">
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
                      Chame um catador pelo mapa sem complicação
                    </h3>
                    <p className="mt-3 max-w-[55ch] text-base leading-relaxed text-muted">
                      Use sua localização atual ou busque pelo CEP, escolha os materiais em passos
                      guiados e acompanhe cada etapa pelo celular.
                    </p>
                    <ul className="mt-6 space-y-3 border-t border-border pt-6 text-base text-ink">
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald" />
                        <span>Mapa inicial com GPS e endereços favoritos em 1 toque</span>
                      </li>
                      <li className="flex items-start gap-3">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-emerald" />
                        <span>Solicitação em 4 etapas claras pensadas para o celular</span>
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
                      Veja os pedidos pendentes com bairro, volume estimado e instruções de retirada
                      antes de aceitar com um toque.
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

        {/* Como funciona em 4 etapas */}
        <section id="como-funciona" className="border-t border-border bg-canvas py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl font-bold text-forest sm:text-3xl">
              Como a coleta acontece em 4 etapas
            </h2>
            <p className="mt-2 max-w-[58ch] text-base text-muted">
              Um fluxo direto pensado para funcionar rápido no computador e no celular.
            </p>

            <div className="mt-10 grid divide-y divide-border rounded-2xl border border-border bg-surface sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="p-6">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-emerald tabular-nums">
                  <MapPin className="h-4 w-4" />
                  Etapa 1
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Confirme o local no mapa
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Use sua localização atual, busque pelo CEP ou toque em um endereço favorito.
                </p>
              </div>
              <div className="p-6">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-semibold text-emerald tabular-nums">
                  <Recycle className="h-4 w-4" />
                  Etapa 2
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Escolha os materiais
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Marque plástico, papel, vidro, metal, eletrônicos ou óleo separado em casa.
                </p>
              </div>
              <div className="p-6">
                <span className="font-display text-sm font-semibold text-emerald tabular-nums">
                  Etapa 3
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Estime a quantidade
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Informe se há pequena quantidade, quantidade moderada ou grande volume.
                </p>
              </div>
              <div className="p-6">
                <span className="font-display text-sm font-semibold text-emerald tabular-nums">
                  Etapa 4
                </span>
                <h3 className="mt-2 font-display text-base font-semibold text-forest">
                  Acompanhe ao vivo
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Veja quando um catador aceita, inicia o deslocamento e conclui a retirada.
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
        <section className="bg-brand-deep py-16 text-white sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Pronto para agendar ou coletar hoje?
              </h2>
              <p className="mt-2 max-w-[54ch] text-base text-white/80">
                Crie sua conta gratuitamente ou acesse seu painel para acompanhar coletas em
                andamento.
              </p>
            </div>
            <Link to="/entrar">
              <Button variant="inverted" size="lg">
                Acessar minha conta
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-canvas py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <BrandMark size="sm" subtitle="Coleta seletiva urbana" />
          <div className="flex flex-wrap items-center gap-6 text-sm text-muted">
            <Link to="/entrar?perfil=morador" className="hover:text-forest">
              Entrar como morador
            </Link>
            <Link to="/entrar?perfil=catador" className="hover:text-forest">
              Entrar como catador
            </Link>
            <Link to="/privacidade" className="hover:text-forest">
              Política de Privacidade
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
