// Estimativa de créditos e custo real por vídeo. A MESMA conta existe em worker/feuilleton_worker/pricing.py
// (testes dos dois lados comparam com tests/fixtures/estimativas.json).
import { ESTILOS, PRICING, ALL_PRODUCTS, type TierId } from "./catalog";

export interface EstimateInput {
  tier: TierId;
  durationS: number;
  style: string;
  engine?: string | null;
  characters?: number;
}
export interface EstimateLine { item: string; qtd: number; unidade: string; creditos: number; usd: number }
export interface Estimate {
  tier: TierId; engine: string | null; durationS: number; shots: number; images: number;
  clips: number; clipSeconds: number; ttsChars: number;
  credits: number; reserve: number; usd: number; brlCost: number; lines: EstimateLine[];
}

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function engineFor(tier: TierId, engine?: string | null): string | null {
  const t = PRICING.tiers[tier];
  if (!t.motores.length) return null;
  if (engine && t.motores.includes(engine)) return engine;
  return t.motor_padrao ?? t.motores[0];
}

export function clipDuration(engineId: string, wanted: number): number {
  const m = PRICING.motores_video[engineId];
  return m.duracoes.find((d) => d >= wanted - 1e-9) ?? m.duracoes[m.duracoes.length - 1];
}

export function estimate(input: EstimateInput): Estimate {
  const tier = PRICING.tiers[input.tier];
  if (!tier) throw new Error("Estilo de produção inválido.");
  const estilo = ESTILOS[input.style];
  if (!estilo) throw new Error("Visual inválido.");
  const dur = Math.max(10, Math.min(Math.round(input.durationS), tier.duracao_max_s));
  const chars = Math.max(1, Math.min(input.characters ?? 1, PRICING.limites.max_personagens));
  const engine = engineFor(input.tier, input.engine);
  let shotS = estilo.segundos_por_imagem;
  // No Filme cada cena dura exatamente um clipe (sem pagar segundos que seriam cortados).
  if (input.tier === "filme" && engine) shotS = clipDuration(engine, Math.max(shotS, tier.segundos_por_plano_min ?? 4));
  const shots = Math.ceil(dur / shotS);
  const images = shots + 1 + chars; // 1 por cena + miniatura + folha de cada personagem
  let clips = 0, clipSeconds = 0;
  if (engine && input.tier === "destaques") {
    clips = Math.max(3, Math.ceil(shots * tier.animacao));
    clipSeconds = clips * clipDuration(engine, tier.clipe_s ?? 4);
  } else if (engine && input.tier === "filme") {
    clips = shots;
    clipSeconds = shots * shotS;
  }
  const u = PRICING.unidades;
  const ttsChars = Math.round(dur * PRICING.chars_por_segundo_narracao);
  const lines: EstimateLine[] = [];
  const add = (item: string, qtd: number, unidade: string, creditos: number, usd: number) =>
    lines.push({ item, qtd, unidade, creditos, usd: round(usd) });
  const scriptUnits = Math.ceil(dur / 600);
  add("Roteiro, personagens e títulos", scriptUnits, "pacote", scriptUnits * u.roteiro.creditos, scriptUnits * u.roteiro.usd);
  add("Imagens (cenas, miniatura e personagens)", images, "imagem", images * u.imagem.creditos, images * u.imagem.usd);
  const k = Math.ceil(ttsChars / 1000);
  add("Narração (Azure Antonio)", k, "mil caracteres", k * u.tts_mil_caracteres.creditos, (ttsChars / 1000) * u.tts_mil_caracteres.usd);
  if (engine && clipSeconds) {
    const m = PRICING.motores_video[engine];
    add(`Clipes de IA: ${m.label}`, clipSeconds, "segundo", clipSeconds * m.creditos_s, clipSeconds * m.usd_s);
  }
  const renderUnits = Math.ceil((dur / 60) * tier.render_fator);
  add("Montagem e render", renderUnits, "minuto", renderUnits * u.render_minuto.creditos, (dur / 60) * tier.render_fator * u.render_minuto.usd);
  const credits = lines.reduce((a, l) => a + l.creditos, 0);
  const usd = round(lines.reduce((a, l) => a + l.usd, 0));
  return {
    tier: input.tier, engine, durationS: dur, shots, images, clips, clipSeconds, ttsChars,
    credits, reserve: Math.ceil(credits * PRICING.reserva_extra), usd, brlCost: round(usd * PRICING.usd_brl, 2), lines,
  };
}

/** Menor preço por crédito entre pacotes e planos (o pior caso para a margem). */
export function minCreditPriceBRL(): number {
  return Math.min(...ALL_PRODUCTS.map((p) => p.preco_brl / p.creditos));
}
export function maxCreditPriceBRL(): number {
  return Math.max(...ALL_PRODUCTS.map((p) => p.preco_brl / p.creditos));
}

/** Margem = receita mínima (pior pacote) ÷ custo real do fornecedor. */
export function marginOf(e: Estimate): number {
  return (e.credits * minCreditPriceBRL()) / Math.max(0.0001, e.brlCost);
}

/** Créditos por unidade de cada item, conferidos contra a margem mínima. */
export function unitMargins() {
  const p = minCreditPriceBRL();
  const out: { item: string; creditos: number; custo_brl: number; margem: number }[] = [];
  for (const [id, un] of Object.entries(PRICING.unidades)) {
    const custo = un.usd * PRICING.usd_brl;
    out.push({ item: id, creditos: un.creditos, custo_brl: round(custo), margem: round((un.creditos * p) / custo, 2) });
  }
  for (const [id, m] of Object.entries(PRICING.motores_video)) {
    const custo = m.usd_s * PRICING.usd_brl;
    out.push({ item: `video:${id}`, creditos: m.creditos_s, custo_brl: round(custo), margem: round((m.creditos_s * p) / custo, 2) });
  }
  return out;
}

export function formatBRL(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
export function formatCredits(v: number): string {
  return `${v.toLocaleString("pt-BR")} créditos`;
}
