import { servicesStatus, supabaseConfigured, demoMode } from "@/lib/env";
import { json } from "@/lib/http";

// Só diz o que está ligado (true/false). Nunca devolve valores de chaves.
export async function GET() {
  return json({ ok: true, demo: demoMode(), supabase: supabaseConfigured(), servicos: servicesStatus().map(({ id, ok }) => ({ id, ok })) });
}
