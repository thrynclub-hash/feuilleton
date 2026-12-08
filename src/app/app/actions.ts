"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { demoMode } from "@/lib/env";
import { ESTILOS, PRESETS, PRICING, TIER_IDS, VOZES } from "@/lib/catalog";

export interface ActionState { erro?: string; ok?: string }
const DEMO = { erro: "Modo demonstração: conecte o Supabase para salvar." };

const ChannelIn = z.object({
  name: z.string().trim().min(2, "Nome muito curto.").max(80),
  niche: z.string().trim().max(160).optional(),
  preset: z.string().refine((v) => v in PRESETS, "Fórmula inválida."),
  style: z.string().refine((v) => v in ESTILOS, "Visual inválido."),
  voice: z.string().refine((v) => VOZES.some((x) => x.id === v), "Voz inválida."),
});

export async function criarCanal(_: ActionState, fd: FormData): Promise<ActionState> {
  if (demoMode()) return DEMO;
  const p = ChannelIn.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: p.error.issues[0].message };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { erro: "Entre na sua conta." };
  const { error } = await supabase.from("channels").insert({ ...p.data, user_id: u.user.id });
  if (error) return { erro: "Não foi possível criar o canal." };
  revalidatePath("/app/canais");
  return { ok: "Canal criado." };
}

export async function apagarCanal(fd: FormData) {
  if (demoMode()) return;
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("channels").delete().eq("id", id.data);
  revalidatePath("/app/canais");
}

const ProjectIn = z.object({
  topic: z.string().trim().min(3, "Descreva o tema em poucas palavras.").max(600),
  title: z.string().trim().max(140).optional(),
  channel_id: z.string().uuid().optional().or(z.literal("")),
  preset: z.string().refine((v) => v in PRESETS, "Fórmula inválida."),
  style: z.string().refine((v) => v in ESTILOS, "Visual inválido."),
  tier: z.enum(TIER_IDS as [string, ...string[]]),
  engine: z.string().optional(),
  aspect: z.enum(["16:9", "9:16"]),
  duration_s: z.coerce.number().int().min(10).max(1800),
  voice: z.string().refine((v) => VOZES.some((x) => x.id === v), "Voz inválida."),
});

export async function criarProjeto(_: ActionState, fd: FormData): Promise<ActionState> {
  if (demoMode()) return DEMO;
  const p = ProjectIn.safeParse(Object.fromEntries(fd));
  if (!p.success) return { erro: p.error.issues[0].message };
  const d = p.data;
  const tier = PRICING.tiers[d.tier as keyof typeof PRICING.tiers];
  if (d.duration_s > tier.duracao_max_s) return { erro: `Duração máxima neste estilo: ${tier.duracao_max_s / 60} min.` };
  const engine = tier.motores.length ? (d.engine && tier.motores.includes(d.engine) ? d.engine : tier.motor_padrao ?? tier.motores[0]) : null;
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { erro: "Entre na sua conta." };
  const { data, error } = await supabase.from("projects").insert({
    channel_id: d.channel_id || null, title: d.title || d.topic.slice(0, 80), topic: d.topic, preset: d.preset, style: d.style,
    tier: d.tier, engine, aspect: d.aspect, duration_s: d.duration_s, voice: d.voice,
  }).select("id").single();
  if (error || !data) return { erro: "Não foi possível criar o projeto." };
  await enviarReferencias(supabase, u.user.id, data.id, fd);
  redirect(`/app/projetos/${data.id}?gerar=roteiro`);
}

const REFS_MAX = 3;
const REF_BYTES = 6 * 1024 * 1024;
const REF_MIMES = ["image/jpeg", "image/png", "image/webp"];

/** Prints do produto/personagem que o cliente manda: guardados no bucket 'media', na pasta dele. */
async function enviarReferencias(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, projectId: string, fd: FormData) {
  const arquivos = fd.getAll("refs").filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0);
  if (!arquivos.length) return;
  const refs: { path: string; mime: string }[] = [];
  for (const [i, f] of arquivos.slice(0, REFS_MAX).entries()) {
    if (f.size > REF_BYTES || !REF_MIMES.includes(f.type)) continue;
    const ext = f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
    const path = `${userId}/refs/${projectId}/${i + 1}.${ext}`;
    const { error } = await supabase.storage.from("media").upload(path, f, { contentType: f.type, upsert: true });
    if (!error) refs.push({ path, mime: f.type });
  }
  if (refs.length) {
    const { data: cur } = await supabase.from("projects").select("meta").eq("id", projectId).maybeSingle();
    await supabase.from("projects").update({ meta: { ...(cur?.meta ?? {}), referencias: refs } }).eq("id", projectId);
  }
}

const SceneIn = z.object({
  n: z.number().int(), ato: z.string().max(40), clima: z.string().max(40).optional(), tipo: z.enum(["narracao", "fala"]),
  personagem: z.string().max(60).nullable().optional(), texto: z.string().max(1200), visual_en: z.string().max(1500),
  camera: z.string().max(40).optional(), image_path: z.string().max(400).nullable().optional(), clip_path: z.string().max(400).nullable().optional(),
  animar: z.boolean().optional(),
});
const EditIn = z.object({
  title: z.string().trim().min(1).max(140),
  gancho: z.string().max(1200),
  cta_final: z.string().max(400).optional(),
  cenas: z.array(SceneIn).max(2000),
  characters: z.array(z.object({ nome: z.string().max(60), papel: z.string().max(80), descricao_visual_en: z.string().max(1500), voz: z.string().max(60).optional(), imagem: z.string().max(400).nullable().optional() })).max(PRICING.limites.max_personagens),
  titulos: z.array(z.string().max(140)).max(10),
  descricao: z.string().max(5000),
  tags: z.array(z.string().max(60)).max(30),
  texto_thumbnail: z.string().max(40),
});

/** Salva o roteiro editado. Bloqueado no banco enquanto a fábrica escreve ou produz. */
export async function salvarProjeto(id: string, raw: unknown): Promise<ActionState> {
  if (demoMode()) return DEMO;
  const p = EditIn.safeParse(raw);
  if (!p.success) return { erro: "Dados inválidos: " + p.error.issues[0].path.join(".") };
  const d = p.data;
  const supabase = await createClient();
  const { data: cur } = await supabase.from("projects").select("meta, script").eq("id", id).maybeSingle();
  if (!cur) return { erro: "Projeto não encontrado." };
  const cenas = d.cenas.map((c, i) => ({ ...c, n: i + 1 }));
  const { error } = await supabase.from("projects").update({
    title: d.title,
    script: { ...(cur.script ?? {}), titulo: d.title, gancho: d.gancho, cta_final: d.cta_final, cenas },
    shots: cenas,
    characters: d.characters,
    meta: { ...(cur.meta ?? {}), titulos: d.titulos, descricao: d.descricao, tags: d.tags, texto_thumbnail: d.texto_thumbnail },
  }).eq("id", id);
  if (error) return { erro: "Não foi possível salvar agora (o projeto pode estar em produção)." };
  revalidatePath(`/app/projetos/${id}`);
  return { ok: "Salvo." };
}

export async function apagarProjeto(fd: FormData) {
  if (demoMode()) return;
  const id = z.string().uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("projects").delete().eq("id", id.data);
  revalidatePath("/app");
  redirect("/app/biblioteca");
}

export async function salvarPerfil(_: ActionState, fd: FormData): Promise<ActionState> {
  if (demoMode()) return DEMO;
  const name = z.string().trim().min(2).max(80).safeParse(fd.get("nome"));
  if (!name.success) return { erro: "Nome inválido." };
  const supabase = await createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return { erro: "Entre na sua conta." };
  const { error } = await supabase.from("profiles").update({ display_name: name.data }).eq("id", u.user.id);
  return error ? { erro: "Não foi possível salvar." } : { ok: "Salvo." };
}
