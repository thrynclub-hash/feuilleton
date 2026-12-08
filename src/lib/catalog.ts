// Catálogo compartilhado (lido de /config/*.json — a mesma fonte que o worker em Python usa).
import pricingJson from "../../config/pricing.json";
import stylesJson from "../../config/styles.json";
import presetsJson from "../../config/presets.json";

export type TierId = "narrado" | "vivo" | "destaques" | "filme";
export type Formato = "16:9" | "9:16";
export type FamiliaVisual = "cartoon" | "2d" | "3d";
export type Objetivo = "novelinha" | "produto" | "canal";

export interface Unidade { label: string; usd: number; creditos: number; por: string; fonte: string; conta: string }
export interface Motor {
  label: string; fornecedor: string; modelo: string; usd_s: number; creditos_s: number;
  audio: boolean; duracoes: number[]; nota: string; fonte: string;
}
export interface Tier {
  label: string; resumo: string; animacao: number; render_fator: number; motores: string[];
  motor_padrao?: string; clipe_s?: number; segundos_por_plano_min?: number; duracao_max_s: number;
}
export interface Produto { codigo: string; nome: string; creditos: number; preco_brl: number; destaque: boolean }
export interface Pricing {
  atualizado_em: string; usd_brl: number; credito_custo_base_brl: number; margem_minima: number;
  chars_por_segundo_narracao: number; reserva_extra: number;
  unidades: Record<"roteiro" | "imagem" | "tts_mil_caracteres" | "render_minuto", Unidade>;
  motores_video: Record<string, Motor>;
  tiers: Record<TierId, Tier>;
  pacotes: Produto[]; planos: Produto[];
  taxas_pagamento: { mercadopago_pix: number; mercadopago_cartao_na_hora: number; fonte: string };
  bonus_cadastro: number;
  limites: { max_creditos_por_job: number; jobs_simultaneos: number; jobs_por_hora: number; regeneracoes_por_hora: number; max_personagens: number };
}
export interface Estilo {
  label: string; familia: FamiliaVisual; referencia: string; segundos_por_imagem: number; formato_padrao: Formato;
  legenda: { modo: string; max_palavras: number; maiusculas: boolean };
  voz_padrao: string; velocidade_voz: string; musica: string; prompt_estilo: string; personagem_padrao: string; camera: string[];
}
export interface Ato { id: string; nome: string; proporcao: number; clima: string; objetivo: string }
export interface Preset {
  label: string; objetivo: Objetivo; descricao: string; estilo_padrao: string; tier_sugerido: TierId; formato_padrao: Formato;
  duracao_padrao_s: number; atos: Ato[]; regras: string[]; exemplo_tema: string;
}

export const PRICING = pricingJson as unknown as Pricing;
export const ESTILOS = (stylesJson as unknown as { estilos: Record<string, Estilo> }).estilos;
export const CLIMAS = (stylesJson as unknown as { climas: Record<string, { luz: string; grade: string }> }).climas;
export const PRESETS = (presetsJson as unknown as { presets: Record<string, Preset> }).presets;
export const TIER_IDS: TierId[] = ["narrado", "vivo", "destaques", "filme"];

/** Primeira decisão do cliente: para que serve o vídeo. Define as fórmulas sugeridas. */
export const OBJETIVOS: { id: Objetivo; label: string; descricao: string }[] = [
  { id: "novelinha", label: "Novelinha para monetizar", descricao: "Drama curto em 9:16 com gancho, conflito e continuação. Feito para views e série." },
  { id: "produto", label: "Divulgar meu produto", descricao: "Anúncio em forma de história: o produto entra na cena e vende sem parecer anúncio." },
  { id: "canal", label: "Canal de histórias", descricao: "Episódios longos de 10–30 min para YouTube, com atos e narração." },
];

/** Famílias visuais: o cliente escolhe o "acabamento", nós escolhemos o que funciona em cada uma. */
export const FAMILIAS: { id: FamiliaVisual; label: string; descricao: string }[] = [
  { id: "cartoon", label: "Cartoon", descricao: "Traço expressivo, closes de reação, cortes rápidos. O mais barato que ainda parece animação." },
  { id: "2d", label: "2D", descricao: "Ilustração pintada ou webcomic, com movimento de câmera e luz por ato." },
  { id: "3d", label: "3D", descricao: "Cara de longa de animação, com diálogos e câmera de cinema." },
];

export const ALL_PRODUCTS: (Produto & { tipo: "pacote" | "plano" })[] = [
  ...PRICING.pacotes.map((p) => ({ ...p, tipo: "pacote" as const })),
  ...PRICING.planos.map((p) => ({ ...p, tipo: "plano" as const })),
];

export function findProduct(codigo: string) {
  return ALL_PRODUCTS.find((p) => p.codigo === codigo) ?? null;
}

/** Vozes neurais oficiais do Azure em pt-BR (mesmo preço). Antonio é a voz aprovada da casa. */
export const VOZES: { id: string; label: string }[] = [
  { id: "pt-BR-AntonioNeural", label: "Antonio (masculina, calma) · padrão" },
  { id: "pt-BR-FranciscaNeural", label: "Francisca (feminina, clara)" },
  { id: "pt-BR-ThalitaNeural", label: "Thalita (feminina, jovem)" },
  { id: "pt-BR-DonatoNeural", label: "Donato (masculina, grave)" },
  { id: "pt-BR-JulioNeural", label: "Julio (masculina, enérgica)" },
  { id: "pt-BR-LeilaNeural", label: "Leila (feminina, suave)" },
];
