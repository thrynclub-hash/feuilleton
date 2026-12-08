"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { salvarProjeto, apagarProjeto } from "../../actions";
import { ESTILOS, PRICING, PRESETS, CLIMAS } from "@/lib/catalog";
import { STATUS_LABEL } from "@/lib/labels";
import { clipDuration, estimate, formatBRL, maxCreditPriceBRL } from "@/lib/pricing";
import { Badge, Button, Card, Field, inputCls, cx } from "@/components/ui";
import type { Character, Job, Project, Scene } from "@/lib/types";

type Tab = "roteiro" | "personagens" | "cenas" | "publicar";
const ACT_TONE: Record<string, string> = { dor: "bg-[#5b6b8a]/30 text-[#b9c6e0]", correria: "bg-[#6b7a7f]/30 text-[#c8d2d4]", virada: "bg-[#c46b2a]/30 text-[#f3b77e]", recompensa: "bg-gold/25 text-gold" };

export function Editor({ project, jobs: initialJobs, saldo: initialSaldo, urls, videoUrl, demo, autoScript }: {
  project: Project; jobs: Job[]; saldo: number; urls: Record<string, string>; videoUrl: string | null; demo: boolean; autoScript: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(project.status === "pronto" ? "publicar" : "roteiro");
  const [title, setTitle] = useState(project.title);
  const [gancho, setGancho] = useState(project.script?.gancho ?? "");
  const [cta, setCta] = useState(project.script?.cta_final ?? "");
  const [cenas, setCenas] = useState<Scene[]>(project.script?.cenas ?? project.shots ?? []);
  const [chars, setChars] = useState<Character[]>(project.characters ?? []);
  const [titulos, setTitulos] = useState((project.meta.titulos ?? []).join("\n"));
  const [descricao, setDescricao] = useState(project.meta.descricao ?? "");
  const [tags, setTags] = useState((project.meta.tags ?? []).join(", "));
  const [thumbTxt, setThumbTxt] = useState(project.meta.texto_thumbnail ?? "");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ t: "ok" | "erro"; m: string } | null>(null);
  const [jobs, setJobs] = useState(initialJobs);
  const [status, setStatus] = useState(project.status);
  const [saldo, setSaldo] = useState(initialSaldo);
  const [saving, startSave] = useTransition();
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const est = useMemo(() => estimate({ tier: project.tier, style: project.style, durationS: project.duration_s, engine: project.engine, characters: Math.max(1, chars.length) }), [project, chars.length]);
  const scriptCost = est.lines[0].creditos;
  const produceCost = Math.ceil((est.credits - scriptCost) * PRICING.reserva_extra);
  const renderCost = est.lines[est.lines.length - 1].creditos + (est.lines.find((l) => l.item.startsWith("Narração"))?.creditos ?? 0);
  const imgCost = PRICING.unidades.imagem.creditos;
  const motor = project.engine ? PRICING.motores_video[project.engine] : null;
  const clipCost = motor ? clipDuration(project.engine!, project.tier === "destaques" ? PRICING.tiers.destaques.clipe_s ?? 4 : 6) * motor.creditos_s : 0;
  const active = jobs.some((j) => j.status === "queued" || j.status === "running");
  const locked = active || status === "roteiro" || status === "produzindo";

  const poll = useCallback(async () => {
    const r = await fetch(`/api/projects/${project.id}/status`, { cache: "no-store" });
    if (!r.ok) return;
    const d = await r.json();
    setJobs((prev) => (JSON.stringify(prev.map((j) => [j.id, j.status, j.progress])) === JSON.stringify(d.jobs.map((j: Job) => [j.id, j.status, j.progress])) ? prev : d.jobs));
    if (typeof d.saldo === "number") setSaldo(d.saldo);
    if (d.status !== status) { setStatus(d.status); router.refresh(); }
  }, [project.id, status, router]);

  useEffect(() => {
    if (!active || demo) return;
    const t = setInterval(poll, 4000);
    return () => clearInterval(t);
  }, [active, demo, poll]);

  const run = useCallback(async (kind: string, cost: number, shot?: number, key?: string) => {
    if (demo) { setMsg({ t: "erro", m: "Modo demonstração: conecte o Supabase para produzir." }); return; }
    if (cost > saldo) { setMsg({ t: "erro", m: `Saldo insuficiente: precisa de ${cost.toLocaleString("pt-BR")} créditos.` }); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await fetch(`/api/projects/${project.id}/jobs`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, shot, idempotencyKey: key ?? crypto.randomUUID() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setMsg({ t: "erro", m: d.erro ?? "Não foi possível iniciar." });
      else { setMsg({ t: "ok", m: `Na fila. Reservados ${Number(d.reservado).toLocaleString("pt-BR")} créditos.` }); await poll(); }
    } finally { setBusy(false); }
  }, [demo, saldo, project.id, poll]);

  useEffect(() => {
    if (autoScript && !started.current && project.status === "rascunho" && !project.script && !demo) {
      started.current = true;
      void run("script", scriptCost, undefined, `auto-script-${project.id}`);
    }
  }, [autoScript, project, demo, run, scriptCost]);

  const save = () => startSave(async () => {
    const r = await salvarProjeto(project.id, {
      title, gancho, cta_final: cta, cenas, characters: chars,
      titulos: titulos.split("\n").map((s) => s.trim()).filter(Boolean), descricao,
      tags: tags.split(",").map((s) => s.trim()).filter(Boolean), texto_thumbnail: thumbTxt,
    });
    setMsg(r.erro ? { t: "erro", m: r.erro } : { t: "ok", m: "Alterações salvas." });
    if (!r.erro) setDirty(false);
  });
  const edit = <T,>(set: (v: T) => void) => (v: T) => { set(v); setDirty(true); };
  const setScene = (i: number, patch: Partial<Scene>) => { setCenas((c) => c.map((s, k) => (k === i ? { ...s, ...patch } : s))); setDirty(true); };

  const job = jobs[0];
  const temRoteiro = cenas.length > 0;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-paper/50">{PRESETS[project.preset]?.label} · {ESTILOS[project.style]?.label} · {PRICING.tiers[project.tier].label}{motor ? ` (${motor.label})` : ""} · {project.aspect} · {Math.round(project.duration_s / 60) || "<1"} min</p>
          <input value={title} onChange={(e) => edit(setTitle)(e.target.value)} disabled={locked} className="w-full bg-transparent font-serif text-3xl font-bold italic focus:outline-none sm:text-4xl" />
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={status === "pronto" ? "mint" : status === "erro" ? "alert" : active ? "gold" : "neutral"}>{STATUS_LABEL[status]}</Badge>
          <span className="text-sm text-paper/50">Saldo {saldo.toLocaleString("pt-BR")}</span>
        </div>
      </div>

      {job && (job.status === "queued" || job.status === "running" || job.status === "failed") && (
        <Card className={job.status === "failed" ? "border-alert/40" : ""}>
          <div className="flex justify-between text-sm"><span className="font-semibold">{job.kind === "script" ? "Roteiro" : job.kind === "produce" ? "Produção" : job.kind === "render" ? "Render" : "Refazer cena"} · {STATUS_LABEL[job.status]}</span><span className="text-paper/50">{job.used_credits.toLocaleString("pt-BR")} de {job.max_credits.toLocaleString("pt-BR")} créditos</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-coral transition-all" style={{ width: `${job.progress}%` }} /></div>
          <p className="mt-2 text-xs text-paper/60">{job.error ?? job.message ?? "Aguardando a fábrica…"}</p>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {!temRoteiro && <Button disabled={busy || locked} onClick={() => run("script", scriptCost)}>Escrever roteiro · {scriptCost} créditos</Button>}
        {temRoteiro && <Button disabled={busy || locked || dirty} onClick={() => run("produce", produceCost)} title={dirty ? "Salve antes" : undefined}>
          {status === "pronto" ? "Produzir de novo" : "Produzir vídeo"} · até {produceCost.toLocaleString("pt-BR")} créditos
        </Button>}
        {temRoteiro && <Button variant="outline" disabled={busy || locked} onClick={() => run("script", scriptCost)}>Reescrever roteiro · {scriptCost}</Button>}
        {status === "pronto" && <Button variant="outline" disabled={busy || locked || dirty} onClick={() => run("render", renderCost)}>Só remontar (texto/legenda) · {renderCost}</Button>}
        {dirty && <Button variant="dark" disabled={saving} onClick={save}>{saving ? "Salvando…" : "Salvar alterações"}</Button>}
      </div>
      <p className="text-xs text-paper/45">Produção reserva até {produceCost.toLocaleString("pt-BR")} créditos (≈ {formatBRL(produceCost * maxCreditPriceBRL())}) e devolve o que não for usado.</p>
      {msg && <p className={cx("text-sm", msg.t === "ok" ? "text-mint" : "text-alert")}>{msg.m}</p>}

      <div className="flex gap-1 border-b border-white/10">
        {(["roteiro", "personagens", "cenas", "publicar"] as Tab[]).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cx("-mb-px border-b-2 px-4 py-2 text-sm", tab === t ? "border-coral font-semibold text-paper" : "border-transparent text-paper/55 hover:text-paper")}>
            {{ roteiro: "Roteiro", personagens: "Personagens", cenas: "Cenas", publicar: "Vídeo e publicação" }[t]}
          </button>
        ))}
      </div>

      {tab === "roteiro" && (
        temRoteiro ? (
          <div className="space-y-4">
            <Field label="Gancho (primeiros segundos)"><textarea value={gancho} disabled={locked} onChange={(e) => edit(setGancho)(e.target.value)} rows={2} className={inputCls} /></Field>
            <div className="space-y-2">
              {cenas.map((s, i) => (
                <div key={i} className="grid gap-2 rounded-xl border border-white/5 bg-ink-2/60 p-3 sm:grid-cols-[90px_1fr]">
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-paper/70">Cena {i + 1}</p>
                    <span className={cx("inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase", ACT_TONE[s.clima ?? s.ato] ?? "bg-white/10")}>{s.ato}</span>
                    {s.tipo === "fala" && <p className="text-paper/50">fala · {s.personagem}</p>}
                  </div>
                  <textarea value={s.texto} disabled={locked} onChange={(e) => setScene(i, { texto: e.target.value })} rows={2} className={inputCls} />
                </div>
              ))}
            </div>
            <Field label="Fechamento / chamada final"><input value={cta} disabled={locked} onChange={(e) => edit(setCta)(e.target.value)} className={inputCls} /></Field>
          </div>
        ) : (
          <Card className="py-10 text-center text-paper/60">{status === "roteiro" || active ? "A fábrica está escrevendo o roteiro…" : "Ainda sem roteiro. Clique em “Escrever roteiro”."}<p className="mt-2 text-xs">Tema: {project.topic}</p></Card>
        )
      )}

      {tab === "personagens" && (
        <div className="grid gap-4 md:grid-cols-2">
          {chars.map((c, i) => (
            <Card key={i} className="grid gap-4 sm:grid-cols-[120px_1fr]">
              <div className="aspect-square overflow-hidden rounded-xl bg-ink-3">
                {c.imagem && urls[c.imagem] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[c.imagem]} alt={c.nome} className="h-full w-full object-cover" />
                )}
              </div>
              <div className="space-y-2">
                <input value={c.nome} disabled={locked} onChange={(e) => { setChars((x) => x.map((y, k) => (k === i ? { ...y, nome: e.target.value } : y))); setDirty(true); }} className={cx(inputCls, "font-semibold")} />
                <p className="text-xs text-paper/50">{c.papel}</p>
                <textarea value={c.descricao_visual_en} disabled={locked} rows={4} onChange={(e) => { setChars((x) => x.map((y, k) => (k === i ? { ...y, descricao_visual_en: e.target.value } : y))); setDirty(true); }} className={cx(inputCls, "text-xs")} />
                <p className="text-[11px] text-paper/40">Descrição visual em inglês: é o que mantém o mesmo rosto e roupa em todas as cenas.</p>
              </div>
            </Card>
          ))}
          {!chars.length && <Card className="text-sm text-paper/60">Os personagens aparecem aqui quando o roteiro fica pronto.</Card>}
        </div>
      )}

      {tab === "cenas" && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cenas.map((s, i) => {
            const img = s.image_path ? urls[s.image_path] : undefined;
            const clip = s.clip_path ? urls[s.clip_path] : undefined;
            return (
              <Card key={i} className="space-y-2 p-3">
                <div className={cx("relative overflow-hidden rounded-xl bg-ink-3", project.aspect === "9:16" ? "aspect-[9/16]" : "aspect-video")}>
                  {clip ? <video src={clip} muted loop playsInline autoPlay className="h-full w-full object-cover" /> : img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="h-full w-full object-cover" />
                  ) : <div className="flex h-full items-center justify-center text-xs text-paper/30">sem imagem ainda</div>}
                  <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold uppercase text-paper backdrop-blur">{i + 1} · {s.ato}</span>
                </div>
                <p className="line-clamp-2 text-xs text-paper/75">{s.texto}</p>
                <textarea value={s.visual_en} disabled={locked} rows={3} onChange={(e) => setScene(i, { visual_en: e.target.value })} className={cx(inputCls, "text-[11px]")} title="Descrição da imagem (inglês)" />
                <p className="text-[10px] text-paper/40">Clima: {CLIMAS[s.clima ?? s.ato]?.luz?.split(",")[0] ?? s.ato} · câmera {s.camera ?? "auto"}</p>
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="outline" className="px-3 py-1 text-xs" disabled={busy || locked || dirty} onClick={() => run("regen_image", imgCost, i + 1)}>Nova imagem · {imgCost}</Button>
                  {motor && <Button variant="outline" className="px-3 py-1 text-xs" disabled={busy || locked || dirty} onClick={() => run("regen_clip", clipCost, i + 1)}>Novo clipe · {clipCost}</Button>}
                </div>
              </Card>
            );
          })}
          {!cenas.length && <Card className="text-sm text-paper/60">As cenas aparecem quando o roteiro fica pronto.</Card>}
        </div>
      )}

      {tab === "publicar" && (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4">
            <div className={cx("overflow-hidden rounded-2xl border border-white/10 bg-black", project.aspect === "9:16" ? "mx-auto aspect-[9/16] max-w-sm" : "aspect-video")}>
              {videoUrl ? <video src={videoUrl} controls playsInline poster={project.thumb_path ? urls[project.thumb_path] : undefined} className="h-full w-full" />
                : project.thumb_path && urls[project.thumb_path] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={urls[project.thumb_path]} alt="" className="h-full w-full object-cover" />
                ) : <div className="flex h-full items-center justify-center text-sm text-paper/40">O vídeo aparece aqui quando ficar pronto.</div>}
            </div>
            {status === "pronto" && (
              <div className="flex flex-wrap gap-2 text-sm">
                <a href={demo ? "#" : `/api/download?projeto=${project.id}&baixar=1`} className="rounded-full bg-coral px-4 py-2 font-semibold">Baixar MP4</a>
                <a href={demo ? "#" : `/api/download?projeto=${project.id}&tipo=thumb&baixar=1`} className="rounded-full border border-white/20 px-4 py-2">Baixar miniatura</a>
                <a href={demo ? "#" : `/api/download?projeto=${project.id}&tipo=srt&baixar=1`} className="rounded-full border border-white/20 px-4 py-2">Legenda .srt</a>
                {project.meta.render?.tamanho_mb && <span className="self-center text-xs text-paper/40">{project.meta.render.tamanho_mb} MB · {Math.round((project.meta.render.duracao_s ?? 0) / 60)} min</span>}
              </div>
            )}
          </div>
          <div className="space-y-4">
            <Field label="Opções de título (um por linha)"><textarea value={titulos} disabled={locked} onChange={(e) => edit(setTitulos)(e.target.value)} rows={4} className={inputCls} /></Field>
            <Field label="Texto da miniatura"><input value={thumbTxt} disabled={locked} maxLength={40} onChange={(e) => edit(setThumbTxt)(e.target.value)} className={inputCls} /></Field>
            <Field label="Descrição"><textarea value={descricao} disabled={locked} onChange={(e) => edit(setDescricao)(e.target.value)} rows={5} className={inputCls} /></Field>
            <Field label="Tags (separadas por vírgula)"><input value={tags} disabled={locked} onChange={(e) => edit(setTags)(e.target.value)} className={inputCls} /></Field>
          </div>
        </div>
      )}

      <div className="flex justify-end border-t border-white/5 pt-4">
        <form action={apagarProjeto} onSubmit={(e) => { if (!confirm("Apagar este projeto?")) e.preventDefault(); }}>
          <input type="hidden" name="id" value={project.id} />
          <button disabled={locked} className="text-xs text-paper/35 hover:text-alert">Apagar projeto</button>
        </form>
      </div>
    </div>
  );
}
