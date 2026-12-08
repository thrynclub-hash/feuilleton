import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { json } from "@/lib/http";
import { demoMode } from "@/lib/env";

// Link assinado (10 min) para baixar um arquivo do próprio projeto. A política do Storage garante que só o dono lê.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const projectId = q.get("projeto");
  const kind = q.get("tipo") ?? "render";
  if (!projectId) return json({ erro: "Informe o projeto." }, 400);
  if (demoMode()) return json({ erro: "Modo demonstração: sem arquivos reais." }, 409);
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("id, user_id, title, render_path, thumb_path, meta").eq("id", projectId).maybeSingle();
  if (!p) return json({ erro: "Projeto não encontrado." }, 404);
  const path = kind === "thumb" ? p.thumb_path : kind === "srt" ? (p.meta as { srt_path?: string })?.srt_path : p.render_path;
  if (!path) return json({ erro: "Arquivo ainda não existe." }, 404);
  const ext = path.split(".").pop();
  const name = `${(p.title as string).normalize("NFD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "video"}.${ext}`;
  const { data, error } = await supabase.storage.from("media").createSignedUrl(path, 600, { download: q.get("baixar") === "1" ? name : undefined });
  if (error || !data) return json({ erro: "Não foi possível gerar o link." }, 500);
  return NextResponse.redirect(data.signedUrl, 302);
}
