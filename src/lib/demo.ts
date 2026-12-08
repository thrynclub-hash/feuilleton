// Dados FICTÍCIOS para o modo demonstração (FEUILLETON_DEMO=1 sem Supabase). Usados nos prints e para avaliar a interface.
import type { AdminOverview, Channel, Job, LedgerRow, Project } from "./types";

const now = "2026-12-07T18:00:00.000Z";
export const demoUser = { id: "demo-user", email: "demo@feuilleton.local", name: "Conta de demonstração", isAdmin: true };
export const demoWallet = { balance: 3420 };

export const demoChannels: Channel[] = [
  { id: "c1", name: "Caderno dos Signos", niche: "Astrologia com humor", preset: "caderno_signos", style: "ilustrado_quente", voice: "pt-BR-AntonioNeural", created_at: now },
  { id: "c2", name: "Virada Silenciosa", niche: "Histórias de superação", preset: "virada_de_vida", style: "lofi_webcomic", voice: "pt-BR-AntonioNeural", created_at: now },
];

const scenes = [
  { n: 1, ato: "dor", clima: "dor", tipo: "narracao" as const, texto: "Seis e quarenta. O ônibus lotado de novo, e você confere o celular escondido.", visual_en: "crowded city bus at dawn, the man checks his phone discreetly, rain on the window", camera: "zoom_in", image_path: "/demo/cena-1.jpg" },
  { n: 2, ato: "dor", clima: "dor", tipo: "narracao" as const, texto: "Ninguém ali sabe o que aquela notificação significa.", visual_en: "close-up of the phone screen glow on his tired face", camera: "zoom_in_left", image_path: "/demo/cena-2.jpg" },
  { n: 3, ato: "correria", clima: "correria", tipo: "narracao" as const, texto: "Há oito meses, você começou um plano que ninguém levou a sério.", visual_en: "late night small kitchen table with notebook, laptop and cold coffee", camera: "pan_right", image_path: "/demo/cena-3.jpg" },
  { n: 4, ato: "virada", clima: "virada", tipo: "narracao" as const, texto: "Até que o primeiro cliente pagou. Depois o segundo. Depois o décimo.", visual_en: "warm sunrise light entering the room, he smiles at the laptop", camera: "zoom_out", image_path: "/demo/cena-4.jpg" },
  { n: 5, ato: "recompensa", clima: "recompensa", tipo: "narracao" as const, texto: "A melhor liberdade é aquela que só você sabe que existe. E você, contaria?", visual_en: "golden hour rooftop, the man calm looking at the city", camera: "pan_up", image_path: "/demo/cena-5.jpg" },
];

export const demoProjects: Project[] = [
  {
    id: "p1", user_id: "demo-user", channel_id: "c2", title: "O segredo do ônibus das 6:40", topic: "Atendente que montou um negócio em segredo",
    preset: "virada_de_vida", style: "lofi_webcomic", tier: "vivo", engine: null, aspect: "16:9", duration_s: 600, voice: "pt-BR-AntonioNeural",
    status: "pronto", script: { titulo: "O segredo do ônibus das 6:40", gancho: scenes[0].texto, cenas: scenes, cta_final: "E você, contaria?" },
    characters: [{ nome: "Rafa", papel: "protagonista", descricao_visual_en: "Brazilian man, 28, dark green cap, gray hoodie", voz: "narrador", imagem: "/demo/personagem.jpg" }],
    shots: scenes, meta: { titulos: ["O segredo do ônibus das 6:40", "Ninguém sabia o que ele fazia no celular", "8 meses em silêncio"], descricao: "Uma história de virada contada em 4 atos.", tags: ["virada", "história", "motivação"], texto_thumbnail: "NINGUÉM SABIA", render: { duracao_s: 604, tamanho_mb: 61 } },
    estimate_credits: 1332, render_path: "/demo/amostra.mp4", thumb_path: "/demo/thumb.jpg", created_at: now, updated_at: now,
  },
  {
    id: "p2", user_id: "demo-user", channel_id: "c1", title: "Virgem ganhou na loteria: os primeiros 365 dias", topic: "Virgem e a loteria",
    preset: "caderno_signos", style: "ilustrado_quente", tier: "narrado", engine: null, aspect: "16:9", duration_s: 480, voice: "pt-BR-AntonioNeural",
    status: "produzindo", script: null, characters: [], shots: [], meta: {}, estimate_credits: 712, render_path: null, thumb_path: null, created_at: now, updated_at: now,
  },
  {
    id: "p3", user_id: "demo-user", channel_id: "c2", title: "Episódio 1: o envelope dourado", topic: "Série curta",
    preset: "serie_curta", style: "palito_expressivo", tier: "filme", engine: "veo31_fast", aspect: "9:16", duration_s: 45, voice: "pt-BR-AntonioNeural",
    status: "roteiro_pronto", script: null, characters: [], shots: [], meta: {}, estimate_credits: 1820, render_path: null, thumb_path: null, created_at: now, updated_at: now,
  },
];

export const demoJobs: Job[] = [
  { id: "j1", project_id: "p2", kind: "produce", status: "running", progress: 46, message: "Imagens: 32 de 70", error: null, max_credits: 790, used_credits: 288, created_at: now, finished_at: null },
];

export const demoLedger: LedgerRow[] = [
  { id: 5, delta: -288, balance_after: 3420, reason: "job_reserve", note: "Reserva: produce", created_at: now },
  { id: 4, delta: 51, balance_after: 3708, reason: "job_refund", note: "Devolução do que não foi usado", created_at: now },
  { id: 3, delta: -1383, balance_after: 3657, reason: "job_reserve", note: "Reserva: produce", created_at: now },
  { id: 2, delta: 4000, balance_after: 5040, reason: "purchase", note: "Estúdio (mercadopago)", created_at: now },
  { id: 1, delta: 50, balance_after: 50, reason: "signup_bonus", note: "Bônus de boas-vindas", created_at: now },
];

export const demoAdmin: AdminOverview = {
  usuarios: 128, receita_brl: 18430.5, creditos_vendidos: 212400, creditos_usados: 168950, custo_usd: 812.42, saldo_em_carteiras: 43450,
  jobs: { done: 611, failed: 9, running: 3, queued: 2 },
  por_fornecedor: [
    { provider: "fal", model: "veo3.1/fast", unidades: 2240, unidade: "segundo", custo_usd: 336, creditos: 80640 },
    { provider: "gemini", model: "nano-banana-2.1", unidades: 9120, unidade: "imagem", custo_usd: 337.44, creditos: 82080 },
    { provider: "azure", model: "pt-BR-AntonioNeural", unidades: 3900, unidade: "mil caracteres", custo_usd: 58.5, creditos: 15600 },
    { provider: "worker", model: "render", unidades: 4200, unidade: "minuto", custo_usd: 50.4, creditos: 16800 },
  ],
  por_dia: [],
};
