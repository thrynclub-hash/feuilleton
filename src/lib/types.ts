import type { TierId } from "./catalog";

export interface Character { nome: string; papel: string; descricao_visual_en: string; voz?: string; imagem?: string | null }
export interface Scene {
  n: number; ato: string; clima?: string; tipo: "narracao" | "fala"; personagem?: string | null; texto: string;
  visual_en: string; camera?: string; image_path?: string | null; clip_path?: string | null; animar?: boolean;
}
export interface ScriptDoc { titulo: string; gancho: string; cenas: Scene[]; cta_final?: string }
export interface ProjectMeta {
  titulos?: string[]; descricao?: string; tags?: string[]; texto_thumbnail?: string; thumbnail_en?: string;
  render?: { duracao_s?: number; tamanho_mb?: number }; srt_path?: string;
}
export interface Project {
  id: string; user_id: string; channel_id: string | null; title: string; topic: string; preset: string; style: string;
  tier: TierId; engine: string | null; aspect: "16:9" | "9:16"; duration_s: number; voice: string;
  status: "rascunho" | "roteiro" | "roteiro_pronto" | "produzindo" | "pronto" | "erro";
  script: ScriptDoc | null; characters: Character[]; shots: Scene[]; meta: ProjectMeta;
  estimate_credits: number | null; render_path: string | null; thumb_path: string | null; created_at: string; updated_at: string;
}
export interface Channel { id: string; name: string; niche: string | null; preset: string; style: string; voice: string; created_at: string }
export interface Job {
  id: string; project_id: string; kind: string; status: string; progress: number; message: string | null; error: string | null;
  max_credits: number; used_credits: number; created_at: string; finished_at: string | null;
}
export interface LedgerRow { id: number; delta: number; balance_after: number; reason: string; note: string | null; created_at: string }
export interface AdminOverview {
  usuarios: number; receita_brl: number; creditos_vendidos: number; creditos_usados: number; custo_usd: number; saldo_em_carteiras: number;
  jobs: Record<string, number> | null;
  por_fornecedor: { provider: string; model: string; unidades: number; unidade: string; custo_usd: number; creditos: number }[];
  por_dia: { dia: string; custo_usd: number; creditos: number }[];
}
