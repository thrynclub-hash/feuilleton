import Image from "next/image";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { HeroDemo } from "@/components/landing/hero-demo";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { ESTILOS, FAMILIAS, OBJETIVOS, PRESETS, PRICING, TIER_IDS, type TierId } from "@/lib/catalog";
import { estimate, formatBRL } from "@/lib/pricing";

const STYLE_IMG: Record<string, string> = {
  lofi_webcomic: "/landing/lofi-1.webp",
  ilustrado_quente: "/landing/estilo-ilustrado-quente.webp",
  palito_explainer: "/landing/estilo-palito-explainer.webp",
  palito_expressivo: "/landing/estilo-palito-expressivo.webp",
  animacao_3d: "/landing/estilo-animacao-3d.webp",
};

const STEPS = [
  { n: "01", t: "Diga o que você quer", d: "Novelinha para monetizar, anúncio do seu produto ou episódio de canal. Cada caminho já vem com a fórmula que funciona." },
  { n: "02", t: "Mande o material", d: "A ideia em uma frase, o nome do negócio, prints do produto ou do perfil. A IA usa as cores, a embalagem e o cenário reais." },
  { n: "03", t: "Escolha o acabamento", d: "Cartoon, 2D ou 3D. A gente mostra o que cada um entrega — e o preço aparece antes de gerar, no seu plano." },
  { n: "04", t: "Receba o vídeo pronto", d: "Roteiro em atos, personagem consistente, voz, legenda colorida, trilha original, efeitos e MP4 no formato escolhido." },
];

const TIER_EXTRA: Record<TierId, string[]> = {
  narrado: ["Ilustração nova a cada 4–7 s", "Zoom e pan contínuos", "Voz natural e legenda colorida", "Trilha original + efeitos"],
  vivo: ["Tudo do Narrado", "Chuva, poeira, brilho de tela, grão", "Cor muda a cada ato", "Cortes na batida da trilha"],
  destaques: ["Tudo do Narrado Vivo", "Clipes de IA no gancho, na virada e no fim", "Movimento onde o olho vai", "Melhor custo por impacto"],
  filme: ["Toda cena animada por IA", "Falas com lip sync em português", "Plano e contraplano", "O topo: parece longa de cinema"],
};

const PLANO_INFO: Record<string, { para: string; itens: string[] }> = {
  plano_criador: {
    para: "Para começar a postar toda semana",
    itens: ["Todos os visuais, sem exceção", "9:16 e 16:9", "Roteiro, voz, legenda, trilha e efeitos", "Print do produto como referência"],
  },
  plano_pro: {
    para: "Para quem publica quase todo dia",
    itens: ["Tudo do Criador", "Espaço para Destaques animados", "Dois vídeos ao mesmo tempo", "Miniatura, título e descrição"],
  },
  plano_estudio: {
    para: "Para agência, produtora ou canal grande",
    itens: ["Tudo do Pro", "Espaço para o estilo Filme", "Prioridade na fila", "Uso comercial do material"],
  },
};

const FAQ = [
  { q: "Preciso ter chave de API ou conta em IA?", a: "Não. Tudo roda dentro do Feuilleton: roteiro, imagens, voz, trilha, efeitos e vídeo. Você paga a mensalidade e pronto." },
  { q: "Preciso aparecer, gravar ou saber editar?", a: "Nada disso. Não há câmera, gravação nem editor: você escreve o que quer, revisa o roteiro e recebe o MP4 pronto, legendado e com trilha." },
  { q: "Quanto tempo leva um vídeo?", a: "O roteiro sai em minutos e você aprova antes de gastar. A produção roda sozinha: em poucos minutos por minuto de vídeo, imagens, voz, legenda, trilha e montagem ficam prontas." },
  { q: "Preciso mandar print do meu produto?", a: "Ajuda muito. Você anexa fotos ou prints do produto, do cardápio ou do perfil, e a IA usa como referência de cor, embalagem e cenário — sem inventar a sua marca." },
  { q: "Qual a diferença entre os acabamentos?", a: "Cartoon é traço expressivo com closes de reação, o mais barato que ainda parece animação. 2D é ilustração pintada ou webcomic, com câmera e luz por ato. 3D tem cara de longa, com diálogos e câmera de cinema." },
  { q: "Posso escolher o estilo e a história?", a: "Sim. Você escolhe o objetivo, o acabamento e conta a história que quiser. A gente entrega as fórmulas e as referências; o roteiro é seu e você edita antes de produzir." },
  { q: "Os vídeos são meus? Posso monetizar?", a: "Sim. O roteiro, as imagens e o vídeo gerados para você são seus para publicar e monetizar. A trilha e os efeitos são originais, gerados por código, sem direitos de terceiros." },
  { q: "Vídeo feito com IA monetiza?", a: "Pode, e é para isso que os níveis servem: gancho forte nos primeiros segundos, corte no ritmo da trilha e legenda palavra a palavra. O que decide é o assunto e a constância, não a ferramenta." },
  { q: "Serve pra minha empresa ou pra vender meu produto?", a: "É um dos caminhos do painel. Você escolhe “Divulgar meu produto”, manda os prints e recebe um anúncio de 60 s em 9:16 que não parece anúncio, com a sua embalagem e o seu cenário reais." },
  { q: "Quais IAs vocês usam?", a: "Roteiro e imagens com modelos de última geração, voz em português do Brasil e clipes de IA nos níveis Destaques e Filme. Nos níveis Narrado e Narrado Vivo o movimento é feito por código: mais barato, com a mesma montagem." },
  { q: "E se o vídeo não ficar bom?", a: "Você aprova o roteiro antes de gastar com produção. Se a produção der erro, o sistema tenta de novo e devolve o que não foi usado." },
  { q: "Posso pagar com Pix?", a: "Sim. Pix para testar sem assinar e cartão para a mensalidade, pelo Mercado Pago. Você cancela quando quiser — o prazo e a forma de pedir reembolso estão em Reembolso e cancelamento." },
];

export default function Home() {
  const creditsFor = (tier: TierId, style: string, engine?: string) =>
    estimate({ tier, style, durationS: 60, engine }).credits;
  const minutos = {
    narrado: creditsFor("narrado", "lofi_webcomic"),
    vivo: creditsFor("vivo", "lofi_webcomic"),
    destaques: creditsFor("destaques", "lofi_webcomic", "veo31_lite_mudo"),
    filme: creditsFor("filme", "animacao_3d", "veo31_lite"),
  };
  const videos = (creditos: number, porVideo: number) => Math.floor(creditos / porVideo);

  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(58,42,92,.55),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(255,91,58,.18),transparent_50%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:grid-cols-2 md:pt-20">
            <div className="space-y-6">
              <Badge tone="gold">Sem gravar · sem editar · sem aparecer · sem chave de API</Badge>
              <h1 className="font-serif text-4xl font-bold italic leading-[1.05] tracking-tight sm:text-6xl">
                Um vídeo pronto pra postar. <span className="text-coral">Sem gravar, sem editar, sem aparecer.</span>
              </h1>
              <p className="max-w-xl text-lg text-paper/75">
                Conta a ideia, manda print do produto e escolhe o acabamento: cartoon, 2D ou 3D. O Feuilleton escreve,
                desenha, narra, legenda e monta o vídeo — novelinha para monetizar ou anúncio que não parece anúncio.
                Você só revisa e posta.
              </p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/entrar?modo=cadastro" className="px-6 py-3 text-base">Criar meu primeiro vídeo</ButtonLink>
                <ButtonLink href="#precos" variant="outline" className="px-6 py-3 text-base">Ver o plano</ButtonLink>
              </div>
              <p className="text-sm text-paper/50">Um plano, sem cobrança por token. A primeira história é por nossa conta.</p>
            </div>
            <HeroDemo />
          </div>
        </section>

        {/* PARA QUE SERVE */}
        <section id="objetivo" className="border-y border-white/5 bg-ink-2/60">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="font-serif text-3xl font-bold italic sm:text-4xl">Primeiro: para que serve o vídeo?</h2>
            <p className="mt-3 max-w-2xl text-paper/70">A mesma IA, três trabalhos diferentes. Você escolhe o destino; a fórmula vem pronta.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {OBJETIVOS.map((o) => (
                <Card key={o.id}>
                  <h3 className="font-semibold">{o.label}</h3>
                  <p className="mt-2 text-sm text-paper/65">{o.descricao}</p>
                  <p className="mt-3 text-xs text-paper/45">
                    {Object.values(PRESETS).filter((p) => p.objetivo === o.id).map((p) => p.label).join(" · ")}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* COMO FUNCIONA */}
        <section id="como-funciona" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Como funciona</h2>
          <p className="mt-3 max-w-2xl text-paper/70">Quatro passos. Você aprova o roteiro, o resto é com a fábrica.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-4">
            {STEPS.map((s) => (
              <Card key={s.n} className="relative overflow-hidden">
                <span className="font-serif text-5xl font-bold italic text-coral/80">{s.n}</span>
                <h3 className="mt-3 text-lg font-semibold">{s.t}</h3>
                <p className="mt-2 text-sm text-paper/65">{s.d}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* MESMO QUE */}
        <section id="mesmo" className="border-y border-white/5 bg-ink-2/60">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="font-serif text-3xl font-bold italic sm:text-4xl">
              Sem aparecer. Sem gravar. Sem editar. <span className="text-coral">Você só escolhe o assunto.</span>
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                "Mesmo começando do zero, sem saber editar nada.",
                "Mesmo que você nunca tenha gravado um vídeo na vida.",
                "Mesmo que só tenha meia hora por dia.",
                "Mesmo que nunca tenha escrito um roteiro — a IA escreve e você revisa.",
                "Mesmo que o objetivo seja vender um produto, não montar canal.",
                "Mesmo que você nunca tenha usado uma IA.",
              ].map((m) => (
                <li key={m} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-ink/50 p-4 text-sm text-paper/75">
                  <span aria-hidden className="mt-px text-coral">✓</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ACABAMENTOS */}
        <section id="estilos" className="bg-paper text-ink">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Cartoon, 2D ou 3D</h2>
            <p className="mt-3 max-w-2xl text-ink/70">
              Três acabamentos, todos com roteiro, personagem, voz, legenda, trilha e efeitos. O que muda é quanto da tela se move — e quanto isso custa.
            </p>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {FAMILIAS.map((f) => {
                const estilos = Object.entries(ESTILOS).filter(([, s]) => s.familia === f.id);
                return (
                  <div key={f.id} className="flex flex-col rounded-3xl border border-ink/10 bg-white/60 p-5">
                    <h3 className="font-serif text-2xl font-bold italic">{f.label}</h3>
                    <p className="mt-1 text-sm text-ink/65">{f.descricao}</p>
                    <div className="mt-4 space-y-3">
                      {estilos.map(([k, s]) => (
                        <figure key={k} className="overflow-hidden rounded-2xl border border-ink/10 bg-white">
                          <div className={`relative ${s.formato_padrao === "9:16" ? "aspect-[4/5]" : "aspect-video"}`}>
                            <Image src={STYLE_IMG[k]} alt={s.label} fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover" />
                          </div>
                          <figcaption className="p-3">
                            <p className="text-sm font-semibold">{s.label}</p>
                            <p className="text-xs text-ink/55">Cena nova a cada {String(s.segundos_por_imagem).replace(".", ",")} s · legenda {s.legenda.modo === "caixa" ? "em caixa" : s.legenda.modo === "palavra" ? "uma palavra por vez" : "palavra a palavra"}</p>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-8 max-w-3xl text-sm text-ink/60">
              Dá para misturar: começar em 2D e animar só os momentos-chave com IA. O painel mostra o custo antes de gerar.
            </p>
          </div>
        </section>

        {/* NÍVEIS */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Quanto a tela se move</h2>
          <p className="mt-3 max-w-2xl text-paper/70">Dentro de cada acabamento, você escolhe o nível. Todos usam o mesmo roteiro — muda a produção.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {TIER_IDS.map((t, i) => {
              const tier = PRICING.tiers[t];
              return (
                <div key={t} className={`flex flex-col rounded-3xl border p-6 ${i === 3 ? "border-ink bg-ink text-paper" : "border-white/10 bg-ink-2/80"}`}>
                  <p className={`text-xs font-bold uppercase tracking-widest ${i === 3 ? "text-gold" : "text-coral"}`}>Nível {i + 1}</p>
                  <h3 className="mt-1 font-serif text-2xl font-bold italic">{tier.label}</h3>
                  <p className={`mt-2 text-sm ${i === 3 ? "text-paper/70" : "text-paper/60"}`}>{tier.resumo}</p>
                  <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                    {TIER_EXTRA[t].map((x) => <li key={x} className="flex gap-2"><span className="text-coral">●</span>{x}</li>)}
                  </ul>
                  <p className={`mt-5 text-xs ${i === 3 ? "text-gold" : "text-paper/50"}`}>{i === 3 ? "Consome mais do plano" : "Incluso no plano"}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* EXEMPLO */}
        <section className="border-y border-white/5 bg-ink-2/50">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
            <div>
              <h2 className="font-serif text-3xl font-bold italic sm:text-4xl">Uma novelinha, por dentro</h2>
              <p className="mt-3 text-paper/70">
                A fórmula que os virais usam, em 4 atos. A cor esfria na dor e esquenta na virada; a legenda pinta dinheiro de verde e problema de vermelho.
              </p>
              <ol className="mt-6 space-y-4 text-sm">
                <li><Badge>Humilhação</Badge> <span className="ml-2">“Esquece esse sonho. Sonho não paga <b className="text-alert">conta</b>.”</span></li>
                <li><Badge>Dúvida</Badge> <span className="ml-2">Sozinho no carro: “será que um dia eu vou conseguir?”</span></li>
                <li><Badge tone="coral">Prova</Badge> <span className="ml-2">“Então me prova que isso dá certo.” E ele prova.</span></li>
                <li><Badge tone="gold">Virada</Badge> <span className="ml-2">Mais <b className="text-mint">visibilidade</b>, mais <b className="text-mint">clientes</b>, mais <b className="text-mint">dinheiro</b>.</span></li>
              </ol>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[1, 3, 4, 5].map((i) => (
                <div key={i} className="relative aspect-video overflow-hidden rounded-2xl border border-white/10">
                  <Image src={`/landing/lofi-${i}.webp`} alt="" fill sizes="25vw" className="object-cover" />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* PREÇOS */}
        <section id="precos" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Um plano, sem token e sem surpresa</h2>
          <p className="mt-3 max-w-2xl text-paper/70">
            Sem pagar por token, por imagem ou por segundo. Você assina, produz e o painel mostra quanto do plano o vídeo vai usar antes de gerar.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PRICING.planos.map((p) => {
              const info = PLANO_INFO[p.codigo];
              const n = videos(p.creditos, minutos.narrado);
              const nv = videos(p.creditos, minutos.vivo);
              const nd = videos(p.creditos, minutos.destaques);
              const nf = videos(p.creditos, minutos.filme);
              return (
                <div key={p.codigo} className={`flex flex-col rounded-3xl border p-6 ${p.destaque ? "border-gold/60 bg-ink-2" : "border-white/10 bg-ink-2/70"}`}>
                  {p.destaque && <Badge tone="gold">Mais escolhido</Badge>}
                  <h3 className="mt-2 font-serif text-2xl font-bold italic">{p.nome}</h3>
                  <p className="text-sm text-paper/60">{info?.para}</p>
                  <p className="mt-5 font-serif text-4xl font-bold italic">
                    {formatBRL(p.preco_brl)}<span className="text-base font-normal not-italic text-paper/50">/mês</span>
                  </p>
                  <p className="mt-1 text-sm text-paper/70">
                    <b>≈{n} vídeos</b> de 1 min no Narrado
                  </p>
                  <p className="text-xs text-paper/45">
                    ≈{nv} no Narrado Vivo · ≈{nd} em Destaques · {nf ? `≈${nf} em Filme` : "Filme sob demanda"}
                  </p>
                  <ul className="mt-5 flex-1 space-y-1.5 text-sm text-paper/75">
                    {info?.itens.map((x) => <li key={x} className="flex gap-2"><span className="text-mint">✓</span>{x}</li>)}
                  </ul>
                  <ButtonLink href="/entrar?modo=cadastro" variant={p.destaque ? "primary" : "outline"} className="mt-5 w-full">
                    Começar
                  </ButtonLink>
                </div>
              );
            })}
          </div>
          <p className="mt-6 max-w-3xl text-xs text-paper/45">
            Contagem baseada em vídeos de 1 minuto em 9:16. Filme consome mais porque cada segundo é gerado por IA; o app avisa antes.
            Pix para pacote avulso, cartão para a mensalidade. Cancele quando quiser.
          </p>
        </section>

        {/* FAQ */}
        <section id="perguntas" className="bg-paper text-ink">
          <div className="mx-auto max-w-3xl px-5 py-20">
            <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Perguntas</h2>
            <div className="mt-8 divide-y divide-ink/10">
              {FAQ.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                    {f.q}<span className="text-coral transition-transform group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2 text-ink/70">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="relative overflow-hidden">
          <Image src="/landing/lofi-5.webp" alt="" fill className="object-cover opacity-30" sizes="100vw" />
          <div className="relative mx-auto max-w-3xl px-5 py-24 text-center">
            <h2 className="font-serif text-4xl font-bold italic sm:text-6xl">A primeira história é por nossa conta.</h2>
            <p className="mt-4 text-lg text-paper/75">Crie a conta e escreva seu primeiro roteiro sem pagar nada.</p>
            <ButtonLink href="/entrar?modo=cadastro" className="mt-8 px-8 py-3 text-base">Começar grátis</ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
