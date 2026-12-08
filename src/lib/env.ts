// Leitura central das variáveis de ambiente. NUNCA devolve valores de segredos para o cliente:
// só "configurado / não configurado".
const v = (name: string) => (process.env[name] ?? "").trim();

export const publicEnv = {
  supabaseUrl: v("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseKey: v("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") || v("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  siteUrl: (v("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000").replace(/\/$/, ""),
  googleAuth: v("NEXT_PUBLIC_AUTH_GOOGLE") === "1",
};

export function supabaseConfigured() {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseKey);
}

/** Modo demonstração: só sem Supabase e com FEUILLETON_DEMO=1 (prints e avaliação local). Nunca em produção. */
export function demoMode() {
  return !supabaseConfigured() && v("FEUILLETON_DEMO") === "1";
}

export function serverEnv() {
  return {
    supabaseSecret: v("SUPABASE_SECRET_KEY") || v("SUPABASE_SERVICE_ROLE_KEY"),
    mpAccessToken: v("MERCADOPAGO_ACCESS_TOKEN"),
    mpWebhookSecret: v("MERCADOPAGO_WEBHOOK_SECRET"),
    kiwifyToken: v("KIWIFY_WEBHOOK_TOKEN"),
    kiwifyProducts: v("KIWIFY_PRODUCTS"),
  };
}

export type ServiceStatus = { id: string; label: string; ok: boolean; onde: string; para: string };

/** Lista para o admin e para /api/health: o que está ligado (sem mostrar valores). */
export function servicesStatus(): ServiceStatus[] {
  const s = serverEnv();
  return [
    { id: "supabase", label: "Supabase (login, banco, arquivos)", ok: supabaseConfigured() && Boolean(s.supabaseSecret), onde: "Vercel + worker", para: "Tudo" },
    { id: "mercadopago", label: "Mercado Pago (Pix e cartão)", ok: Boolean(s.mpAccessToken && s.mpWebhookSecret), onde: "Vercel", para: "Venda de créditos" },
    { id: "kiwify", label: "Kiwify (opcional)", ok: Boolean(s.kiwifyToken && s.kiwifyProducts), onde: "Vercel", para: "Venda pela Kiwify" },
    { id: "gemini", label: "Gemini API (roteiro e imagens)", ok: Boolean(v("GEMINI_API_KEY")), onde: "worker", para: "Roteiro e imagens" },
    { id: "azure", label: "Azure Speech (voz Antonio)", ok: Boolean(v("AZURE_SPEECH_KEY") && v("AZURE_SPEECH_REGION")), onde: "worker", para: "Narração" },
    { id: "fal", label: "fal.ai (Veo 3.1 e Seedance 2.5)", ok: Boolean(v("FAL_KEY")), onde: "worker", para: "Destaques e Filme" },
  ];
}
