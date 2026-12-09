import { NextResponse } from "next/server";
import { demoMode, publicEnv, supabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/**
 * Diagnóstico da sessão: mostra o que getUser()/getBalance() enxergam, com o erro cru
 * do Supabase (RLS, coluna faltando etc.). Só devolve dados da própria conta de quem pede.
 * Apagar depois que o /app/admin estiver de pé.
 */
export async function GET() {
  const base = {
    demo: demoMode(),
    supabase_configurado: supabaseConfigured(),
    projeto: (() => { try { return new URL(publicEnv.supabaseUrl).host; } catch { return "url invalida"; } })(),
  };
  if (demoMode() || !supabaseConfigured()) return NextResponse.json({ ...base, aviso: "sem supabase" });

  const supabase = await createClient();
  const { data: au, error: eAuth } = await supabase.auth.getUser();
  const user = au.user;
  if (!user) return NextResponse.json({ ...base, logado: false, auth_erro: eAuth?.message ?? null });
  const id = user.id;

  const p = await supabase.from("profiles").select("display_name, role").eq("id", id).maybeSingle();
  const w = await supabase.from("wallets").select("balance").maybeSingle();

  return NextResponse.json({
    ...base,
    logado: true,
    user_id: id,
    email: user.email ?? null,
    perfil: p.data,
    perfil_erro: p.error ? `${p.error.code ?? ""}: ${p.error.message}` : null,
    carteira: w.data,
    carteira_erro: w.error ? `${w.error.code ?? ""}: ${w.error.message}` : null,
    isAdmin: p.data?.role === "admin",
  });
}
