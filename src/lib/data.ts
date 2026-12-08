import "server-only";
import { redirect } from "next/navigation";
import { demoMode, supabaseConfigured } from "./env";
import { createClient } from "./supabase/server";
import * as demo from "./demo";
import type { AdminOverview, Channel, Job, LedgerRow, Project } from "./types";

export interface SessionUser { id: string; email: string; name: string; isAdmin: boolean }

/** Usuário logado (ou null). Em modo demonstração devolve a conta fictícia. */
export async function getUser(): Promise<SessionUser | null> {
  if (demoMode()) return demo.demoUser;
  if (!supabaseConfigured()) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: prof } = await supabase.from("profiles").select("display_name, role").eq("id", data.user.id).maybeSingle();
  const email = data.user.email ?? "";
  const isAdmin = prof?.role === "admin"; // vira admin pelo SQL do SUPABASE-SETUP (profiles.role)
  return { id: data.user.id, email, name: prof?.display_name || email.split("@")[0], isAdmin };
}

export async function requireUser(next = "/app"): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect(`/entrar?proximo=${encodeURIComponent(next)}`);
  return u;
}

export async function requireAdmin(): Promise<SessionUser> {
  const u = await requireUser("/app/admin");
  if (!u.isAdmin) redirect("/app");
  return u;
}

export async function getBalance(): Promise<number> {
  if (demoMode()) return demo.demoWallet.balance;
  const supabase = await createClient();
  const { data } = await supabase.from("wallets").select("balance").maybeSingle();
  return data?.balance ?? 0;
}

export async function listChannels(): Promise<Channel[]> {
  if (demoMode()) return demo.demoChannels;
  const supabase = await createClient();
  const { data } = await supabase.from("channels").select("*").order("created_at", { ascending: false });
  return (data ?? []) as Channel[];
}

export async function listProjects(limit = 50): Promise<Project[]> {
  if (demoMode()) return demo.demoProjects.slice(0, limit);
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").order("updated_at", { ascending: false }).limit(limit);
  return (data ?? []) as Project[];
}

export async function getProject(id: string): Promise<Project | null> {
  if (demoMode()) return demo.demoProjects.find((p) => p.id === id) ?? null;
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("*").eq("id", id).maybeSingle();
  return (data as Project) ?? null;
}

export async function listJobs(projectId?: string, limit = 20): Promise<Job[]> {
  if (demoMode()) return demo.demoJobs.filter((j) => !projectId || j.project_id === projectId);
  const supabase = await createClient();
  let q = supabase.from("jobs").select("id, project_id, kind, status, progress, message, error, max_credits, used_credits, created_at, finished_at")
    .order("created_at", { ascending: false }).limit(limit);
  if (projectId) q = q.eq("project_id", projectId);
  const { data } = await q;
  return (data ?? []) as Job[];
}

export async function listLedger(limit = 50): Promise<LedgerRow[]> {
  if (demoMode()) return demo.demoLedger;
  const supabase = await createClient();
  const { data } = await supabase.from("credit_ledger").select("id, delta, balance_after, reason, note, created_at")
    .order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as LedgerRow[];
}

export async function adminOverview(days = 30): Promise<AdminOverview | null> {
  if (demoMode()) return demo.demoAdmin;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview", { p_days: days });
  if (error) return null;
  return data as AdminOverview;
}

export { REASON_LABEL, STATUS_LABEL } from "./labels";

/** URLs assinadas (1 h) para mostrar imagens/clipes do bucket privado. No demo, os caminhos já são públicos. */
export async function mediaUrls(paths: (string | null | undefined)[]): Promise<Record<string, string>> {
  const list = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  if (!list.length) return {};
  if (demoMode()) return Object.fromEntries(list.map((p) => [p, p.startsWith("/") ? p : ""]));
  const supabase = await createClient();
  const { data } = await supabase.storage.from("media").createSignedUrls(list, 3600);
  const out: Record<string, string> = {};
  for (const r of data ?? []) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  return out;
}
