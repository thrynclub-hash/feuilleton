import type { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse, json } from "@/lib/http";
import { jobMaxCredits, type JobKind } from "@/lib/job-cost";
import { PRICING } from "@/lib/catalog";
import { demoMode, supabaseConfigured } from "@/lib/env";
import type { Project } from "@/lib/types";

const Body = z.object({
  kind: z.enum(["script", "produce", "regen_image", "regen_clip", "render"]),
  idempotencyKey: z.string().min(8).max(100),
  shot: z.number().int().min(1).max(2000).optional(),
});

// Cria um job: o custo é calculado AQUI no servidor (config/pricing.json) e reservado de forma atômica no banco.
export async function POST(req: NextRequest, ctx: RouteContext<"/api/projects/[id]/jobs">) {
  if (demoMode()) return json({ erro: "Modo demonstração: conecte o Supabase para produzir." }, 409);
  if (!supabaseConfigured()) return json({ erro: "Supabase não configurado." }, 503);
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ erro: "Pedido inválido." }, 400);
  const { kind, idempotencyKey, shot } = parsed.data;
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return json({ erro: "Entre na sua conta." }, 401);
    const { data: project } = await supabase.from("projects").select("*").eq("id", id).maybeSingle<Project>();
    if (!project) return json({ erro: "Projeto não encontrado." }, 404);
    if (kind !== "script" && !project.script?.cenas?.length) return json({ erro: "Gere ou escreva o roteiro primeiro." }, 409);
    if ((kind === "regen_image" || kind === "regen_clip") && (!shot || shot > (project.shots?.length ?? 0)))
      return json({ erro: "Cena inválida." }, 400);
    if (kind === "regen_clip" && !PRICING.tiers[project.tier].motores.length) return json({ erro: "Este estilo não usa clipes de IA." }, 400);

    const admin = createAdminClient();
    const bucket = kind.startsWith("regen") ? "regen" : "jobs";
    const max = kind.startsWith("regen") ? PRICING.limites.regeneracoes_por_hora : PRICING.limites.jobs_por_hora;
    const { data: allowed, error: rlErr } = await admin.rpc("rate_limit_hit", { p_user: auth.user.id, p_bucket: bucket, p_max: max, p_window_s: 3600 });
    if (rlErr) throw rlErr;
    if (!allowed) return json({ erro: "Muitas solicitações nesta hora. Tente mais tarde." }, 429);

    const shotSeconds = shot ? Math.max(4, (project.shots[shot - 1]?.texto?.split(/\s+/).length ?? 9) / 2.25) : undefined;
    const maxCredits = jobMaxCredits(kind as JobKind, project, { shotSeconds });
    const { data: job, error } = await admin.rpc("enqueue_job", {
      p_user: auth.user.id, p_project: project.id, p_kind: kind,
      p_params: { shot: shot ?? null, tier: project.tier, engine: project.engine, style: project.style },
      p_max_credits: maxCredits, p_idem: idempotencyKey,
    });
    if (error) throw error;
    if (kind === "produce") await admin.from("projects").update({ estimate_credits: maxCredits }).eq("id", project.id);
    return json({ job, reservado: maxCredits }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest) {
  // cancelar um job que ainda está na fila (devolve a reserva)
  const jobId = req.nextUrl.searchParams.get("job");
  if (!jobId) return json({ erro: "Informe o job." }, 400);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("cancel_my_job", { p_job: jobId });
    if (error) throw error;
    return json({ job: data });
  } catch (e) {
    return errorResponse(e);
  }
}
