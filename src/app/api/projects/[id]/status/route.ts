import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { json } from "@/lib/http";
import { demoMode } from "@/lib/env";
import { demoJobs, demoProjects } from "@/lib/demo";

// Consulta leve para a tela acompanhar a produção (polling a cada poucos segundos).
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/projects/[id]/status">) {
  const { id } = await ctx.params;
  if (demoMode()) {
    const p = demoProjects.find((x) => x.id === id);
    return json({ status: p?.status ?? "rascunho", jobs: demoJobs.filter((j) => j.project_id === id) });
  }
  const supabase = await createClient();
  const [{ data: p }, { data: jobs }, { data: wallet }] = await Promise.all([
    supabase.from("projects").select("status, updated_at").eq("id", id).maybeSingle(),
    supabase.from("jobs").select("id, kind, status, progress, message, error, max_credits, used_credits, created_at, finished_at")
      .eq("project_id", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("wallets").select("balance").maybeSingle(),
  ]);
  if (!p) return json({ erro: "Projeto não encontrado." }, 404);
  return json({ status: p.status, updated_at: p.updated_at, jobs: jobs ?? [], saldo: wallet?.balance ?? 0 });
}
