import Image from "next/image";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { HeroDemo } from "@/components/landing/hero-demo";
import { Calculator } from "@/components/landing/calculator";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { ESTILOS, PRESETS, PRICING, TIER_IDS } from "@/lib/catalog";
import { estimate, formatBRL, maxCreditPriceBRL } from "@/lib/pricing";

const STEPS = [
  { n: "01", t: "Conte a ideia", d: "Um tema, um signo, um negócio ou só uma frase. Escolha a fórmula (virada de vida, signos, dia 1 dia 2, série curta) e o visual." },
  { n: "02", t: "Receba o roteiro em atos", d: "Gancho nos primeiros segundos, atos com clima próprio, marcos de tempo e final com pergunta ou “Continua…”. Você edita tudo." },
  { n: "03", t: "Personagens e cenas", d: "Bíblia de personagens com o mesmo rosto em todas as cenas, imagem nova a cada poucos segundos e, nos estilos animados, clipes de IA." },
  { n: "04", t: "Vídeo pronto", d: "Narração natural, legenda palavra a palavra com dinheiro em verde e problema em vermelho, trilha original, MP4, miniatura e títulos." },
];

const TIER_EXTRA: Record<string, string[]> = {
  narrado: ["Ilustração nova a cada 4–7 s", "Zoom e pan contínuos", "Voz Antonio (Azure)", "Legenda colorida e trilha"],
  vivo: ["Tudo do Narrado", "Chuva, poeira, brilho de tela, grão", "Cor muda a cada ato", "Nada fica parado"],
  destaques: ["Tudo do Narrado Vivo", "Clipes de IA no gancho, nas viradas e no final", "Veo 3.1 Lite"],
  filme: ["Toda cena animada por IA", "Falas com lip sync em português", "Veo 3.1 Fast (padrão), Seedance 2.5 ou Veo 3.1 (máximo)"],
};

const FAQ = [
  { q: "Preciso ter chave de API ou conta em IA?", a: "Não. Tudo roda dentro do Feuilleton: roteiro, imagens, voz e vídeo. Você só compra créditos." },
  { q: "Quanto custa um vídeo?", a: "Depende do estilo, do visual e da duração. A calculadora mostra antes; no app, o custo aparece antes de gerar e o que não for usado volta para o saldo." },
  { q: "Os vídeos são meus? Posso monetizar?", a: "Sim. O roteiro, as imagens e o vídeo gerados para você são seus para publicar e monetizar. A trilha é original, gerada por código, sem direitos de terceiros." },
  { q: "Qual a diferença entre os estilos?", a: "Narrado é ilustração com movimento de câmera. Narrado Vivo adiciona efeitos e cor por ato. Destaques Animados põe clipes de IA nos momentos-chave. Filme anima todas as cenas, com falas e lip sync." },
  { q: "Que voz é usada?", a: "A voz neural Antonio (pt-BR), calma e natural, pelo serviço oficial da Microsoft Azure. No Filme, as falas dos personagens saem do próprio motor de vídeo, sincronizadas com a boca." },
  { q: "Posso pagar com Pix?", a: "Sim. Pacotes avulsos com Pix ou cartão pelo Mercado Pago, e planos mensais no cartão. Os créditos entram assim que o pagamento é aprovado." },
  { q: "E se a produção der erro?", a: "O sistema tenta de novo sozinho. Se não der, os créditos reservados e não usados voltam automaticamente para o seu saldo." },
];

export default function Home() {
  const ref = (tier: (typeof TIER_IDS)[number], dur: number, engine?: string) =>
    estimate({ tier, style: "lofi_webcomic", durationS: dur, engine }).credits;
  const pmax = maxCreditPriceBRL();
  const looks = [
    { k: "lofi_webcomic", img: "/landing/lofi-1.webp", v: false },
    { k: "ilustrado_quente", img: "/landing/estilo-ilustrado-quente.webp", v: false },
    { k: "palito_explainer", img: "/landing/estilo-palito-explainer.webp", v: false },
    { k: "palito_expressivo", img: "/landing/estilo-palito-expressivo.webp", v: true },
    { k: "animacao_3d", img: "/landing/estilo-animacao-3d.webp", v: true },
  ];
  return (
    <>
      <SiteHeader />
      <main>
        {/* HERO */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(58,42,92,.55),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(255,91,58,.18),transparent_50%)]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-14 md:grid-cols-2 md:pt-20">
            <div className="space-y-6">
              <Badge tone="gold">Novo · sem chave de API, sem edição</Badge>
              <h1 className="font-serif text-4xl font-bold italic leading-[1.05] tracking-tight sm:text-6xl">
                Seu canal de histórias, <span className="text-coral">do roteiro ao vídeo pronto.</span>
              </h1>
              <p className="max-w-xl text-lg text-paper/75">
                Você diz o tema. O Feuilleton escreve em capítulos, cria os personagens, desenha cada cena, narra com voz natural,
                legenda do jeito que prende e entrega o MP4 com miniatura e título.
              </p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/entrar?modo=cadastro" className="px-6 py-3 text-base">Criar meu primeiro vídeo</ButtonLink>
                <ButtonLink href="#estilos" variant="outline" className="px-6 py-3 text-base">Ver os estilos</ButtonLink>
              </div>
              <p className="text-sm text-paper/50">{PRICING.bonus_cadastro} créditos de boas-vindas. Pix ou cartão.</p>
            </div>
            <HeroDemo />
          </div>
        </section>

        {/* FAIXA */}
        <section className="border-y border-white/5 bg-ink-2/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-2 px-5 py-5 text-sm text-paper/60">
            <span className="font-semibold text-paper/80">Feito para canais de</span>
            {Object.values(PRESETS).map((p) => <span key={p.label}>{p.label}</span>)}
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

        {/* ESTILOS (tiers) */}
        <section id="estilos" className="bg-paper text-ink">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Do mais barato ao cinema</h2>
            <p className="mt-3 max-w-2xl text-ink/70">Todos com roteiro, personagens, voz, legenda, trilha e miniatura. O que muda é quanto da tela se move.</p>
            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {TIER_IDS.map((t, i) => {
                const tier = PRICING.tiers[t];
                const c1 = ref(t, 60), c10 = ref(t, t === "filme" ? 600 : 600);
                return (
                  <div key={t} className={`flex flex-col rounded-3xl border p-6 ${i === 3 ? "border-ink bg-ink text-paper" : "border-ink/10 bg-white/60"}`}>
                    <p className={`text-xs font-bold uppercase tracking-widest ${i === 3 ? "text-gold" : "text-coral"}`}>Nível {i + 1}</p>
                    <h3 className="mt-1 font-serif text-2xl font-bold italic">{tier.label}</h3>
                    <p className={`mt-2 text-sm ${i === 3 ? "text-paper/70" : "text-ink/70"}`}>{tier.resumo}</p>
                    <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                      {TIER_EXTRA[t].map((x) => <li key={x} className="flex gap-2"><span className="text-coral">●</span>{x}</li>)}
                    </ul>
                    <div className={`mt-5 rounded-2xl p-3 text-sm ${i === 3 ? "bg-white/5" : "bg-ink/5"}`}>
                      <p><b>{c1.toLocaleString("pt-BR")}</b> créditos / 1 min</p>
                      <p><b>{c10.toLocaleString("pt-BR")}</b> créditos / 10 min</p>
                      <p className={`mt-1 text-xs ${i === 3 ? "text-paper/50" : "text-ink/50"}`}>até {formatBRL(c10 * pmax)} por 10 min{t === "filme" ? " (Veo 3.1 Fast)" : ""}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* GALERIA DE VISUAIS */}
        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Escolha o visual do seu canal</h2>
          <p className="mt-3 max-w-2xl text-paper/70">Cada visual tem ritmo, luz e legenda próprios, calibrados a partir do que funciona hoje em canais de história.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-6">
            {looks.map((l, i) => {
              const s = ESTILOS[l.k];
              return (
                <figure key={l.k} className={`group overflow-hidden rounded-3xl border border-white/10 bg-ink-2 ${i < 3 ? "md:col-span-2" : "md:col-span-3"}`}>
                  <div className={`relative overflow-hidden ${l.v ? "aspect-[4/5]" : "aspect-video"}`}>
                    <Image src={l.img} alt={s.label} fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-[2500ms] group-hover:scale-110" />
                  </div>
                  <figcaption className="space-y-1 p-4">
                    <p className="font-semibold">{s.label}</p>
                    <p className="text-sm text-paper/60">Imagem nova a cada {String(s.segundos_por_imagem).replace(".", ",")} s · {s.formato_padrao} · legenda {s.legenda.modo === "caixa" ? "em caixa" : s.legenda.modo === "palavra" ? "uma palavra por vez" : "palavra a palavra"}</p>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>

        {/* EXEMPLO */}
        <section className="border-y border-white/5 bg-ink-2/50">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2">
            <div>
              <h2 className="font-serif text-3xl font-bold italic sm:text-4xl">Um capítulo, por dentro</h2>
              <p className="mt-3 text-paper/70">A fórmula “Virada de vida” em 4 atos. A cor da imagem esfria na dor e esquenta depois da virada; a legenda pinta dinheiro de verde e problema de vermelho.</p>
              <ol className="mt-6 space-y-4 text-sm">
                <li><Badge>Dor</Badge> <span className="ml-2">Seis e quarenta. O ônibus lotado e mais um <b className="text-alert">boleto</b> vencendo.</span></li>
                <li><Badge>Correria</Badge> <span className="ml-2">Oito meses de madrugada, um plano que ninguém levou a sério.</span></li>
                <li><Badge tone="coral">Virada</Badge> <span className="ml-2">O primeiro <b className="text-mint">cliente</b> pagou. Depois o segundo.</span></li>
                <li><Badge tone="gold">Recompensa</Badge> <span className="ml-2">A <b className="text-mint">liberdade</b> que só você sabe que existe. E você, contaria?</span></li>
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

        {/* CALCULADORA + PREÇOS */}
        <section id="precos" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="font-serif text-3xl font-bold italic sm:text-5xl">Preço claro, antes de gerar</h2>
          <p className="mt-3 max-w-2xl text-paper/70">Você compra créditos e gasta por vídeo. Nada de mensalidade obrigatória, nada de chave de API.</p>
          <div className="mt-10"><Calculator /></div>
          <h3 className="mt-16 text-xl font-semibold">Pacotes avulsos (Pix ou cartão)</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-4">
            {PRICING.pacotes.map((p) => (
              <Card key={p.codigo} className={p.destaque ? "border-coral/60" : ""}>
                {p.destaque && <Badge tone="coral">Mais escolhido</Badge>}
                <p className="mt-2 font-semibold">{p.nome}</p>
                <p className="font-serif text-3xl font-bold italic">{formatBRL(p.preco_brl)}</p>
                <p className="text-sm text-paper/60">{p.creditos.toLocaleString("pt-BR")} créditos</p>
                <ButtonLink href="/entrar?modo=cadastro" variant={p.destaque ? "primary" : "outline"} className="mt-4 w-full">Comprar</ButtonLink>
              </Card>
            ))}
          </div>
          <h3 className="mt-12 text-xl font-semibold">Planos mensais (cartão)</h3>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {PRICING.planos.map((p) => (
              <Card key={p.codigo} className={p.destaque ? "border-gold/60" : ""}>
                {p.destaque && <Badge tone="gold">Melhor custo</Badge>}
                <p className="mt-2 font-semibold">{p.nome}</p>
                <p className="font-serif text-3xl font-bold italic">{formatBRL(p.preco_brl)}<span className="text-base font-normal not-italic text-paper/50">/mês</span></p>
                <p className="text-sm text-paper/60">{p.creditos.toLocaleString("pt-BR")} créditos por mês</p>
              </Card>
            ))}
          </div>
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
            <h2 className="font-serif text-4xl font-bold italic sm:text-6xl">O primeiro capítulo é por nossa conta.</h2>
            <p className="mt-4 text-lg text-paper/75">Crie a conta, ganhe {PRICING.bonus_cadastro} créditos e veja seu canal ganhar vida.</p>
            <ButtonLink href="/entrar?modo=cadastro" className="mt-8 px-8 py-3 text-base">Começar grátis</ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
