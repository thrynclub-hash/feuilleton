"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv, supabaseConfigured } from "@/lib/env";

export interface AuthState { erro?: string; ok?: string }

const safeNext = (n: FormDataEntryValue | null) => {
  const s = typeof n === "string" ? n : "";
  return s.startsWith("/app") && !s.startsWith("//") ? s : "/app";
};
const Cred = z.object({ email: z.string().trim().toLowerCase().email("E-mail inválido."), senha: z.string().min(8, "A senha precisa de 8 caracteres ou mais.").max(72) });

export async function entrar(_: AuthState, fd: FormData): Promise<AuthState> {
  if (!supabaseConfigured()) return { erro: "Supabase não configurado neste servidor." };
  const p = Cred.safeParse({ email: fd.get("email"), senha: fd.get("senha") });
  if (!p.success) return { erro: p.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: p.data.email, password: p.data.senha });
  if (error) return { erro: error.message.includes("confirm") ? "Confirme seu e-mail antes de entrar." : "E-mail ou senha incorretos." };
  redirect(safeNext(fd.get("proximo")));
}

export async function cadastrar(_: AuthState, fd: FormData): Promise<AuthState> {
  if (!supabaseConfigured()) return { erro: "Supabase não configurado neste servidor." };
  const p = Cred.extend({ nome: z.string().trim().min(2, "Diga seu nome.").max(80), aceite: z.literal("on", { message: "Aceite os Termos para continuar." }) })
    .safeParse({ email: fd.get("email"), senha: fd.get("senha"), nome: fd.get("nome"), aceite: fd.get("aceite") });
  if (!p.success) return { erro: p.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: p.data.email, password: p.data.senha,
    options: { data: { name: p.data.nome }, emailRedirectTo: `${publicEnv.siteUrl}/auth/callback?proximo=/app` },
  });
  if (error) return { erro: error.message.includes("registered") ? "Este e-mail já tem conta. Entre." : "Não foi possível criar a conta agora." };
  if (data.session) redirect("/app");
  return { ok: "Enviamos um link de confirmação para o seu e-mail." };
}

export async function entrarComGoogle(fd: FormData) {
  if (!supabaseConfigured()) redirect("/entrar?erro=config");
  const origin = (await headers()).get("origin") || publicEnv.siteUrl;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google", options: { redirectTo: `${origin}/auth/callback?proximo=${encodeURIComponent(safeNext(fd.get("proximo")))}` },
  });
  if (error || !data.url) redirect("/entrar?erro=google");
  redirect(data.url);
}
