"use client";
import { useActionState, useMemo, useState } from "react";
import Image from "next/image";
import { criarProjeto, type ActionState } from "../actions";
import { ESTILOS, FAMILIAS, OBJETIVOS, PRESETS, PRICING, TIER_IDS, VOZES, type Objetivo, type TierId } from "@/lib/catalog";
import { estimate, formatBRL, maxCreditPriceBRL } from "@/lib/pricing";
import { Button, Card, Field, inputCls, cx } from "@/components/ui";
import type { Channel } from "@/lib/types";

const STYLE_IMG: Record<string, string> = {
  lofi_webcomic: "/landing/lofi-1.webp", ilustrado_quente: "/landing/estilo-ilustrado-quente.webp", palito_explainer: "/landing/estilo-palito-explainer.webp",
  palito_expressivo: "/landing/estilo-palito-expressivo.webp", animacao_3d: "/landing/estilo-animacao-3d.webp",
};
const DURS = [30, 45, 60, 90, 180, 300, 480, 600, 900, 1200, 1800];
const fmtDur = (s: number) => (s < 60 ? `${s} s` : `${s / 60} min`);
const PRESET_INICIAL = "virada_de_vida";
/** Fórmula que abre cada objetivo (a mais barata que ainda entrega o resultado). */
const PRESET_DO_OBJETIVO: Record<Objetivo, string> = {
  novelinha: "novelinha_3atos",
  produto: "negocio",
  canal: "virada_de_vida",
};

export function NewProjectForm({ channels, saldo, canal }: { channels: Channel[]; saldo: number; canal?: string }) {
  const ch = channels.find((c) => c.id === canal);
  const presetInicial = ch?.preset && ch.preset in PRESETS ? ch.preset : PRESET_INICIAL;
  const [preset, setPreset] = useState(presetInicial);
  const [objetivo, setObjetivo] = useState<Objetivo>(PRESETS[presetInicial].objetivo);
  const [style, setStyle] = useState(ch?.style ?? PRESETS[presetInicial].estilo_padrao);
  const [tier, setTier] = useState<TierId>(PRESETS[presetInicial].tier_sugerido);
  const [engine, setEngine] = useState(PRICING.tiers.filme.motor_padrao ?? "veo31_fast");
  const [aspect, setAspect] = useState<"16:9" | "9:16">(ESTILOS[style].formato_padrao);
  const [dur, setDur] = useState(PRESETS[presetInicial].duracao_padrao_s);
  const [topic, setTopic] = useState("");
  const [state, action, pending] = useActionState<ActionState, FormData>(criarProjeto, {});
  const max = PRICING.tiers[tier].duracao_max_s;
  const d = Math.min(dur, max);
  const e = useMemo(() => estimate({ tier, style, durationS: d, engine: tier === "filme" ? engine : undefined }), [tier, style, d, engine]);
  const falta = e.reserve > saldo;

  const pickPreset = (k: string) => {
    setPreset(k);
    const p = PRESETS[k];
    setObjetivo(p.objetivo); setStyle(p.estilo_padrao); setTier(p.tier_sugerido); setAspect(p.formato_padrao); setDur(p.duracao_padrao_s);
  };
  const pickObjetivo = (o: Objetivo) => {
    setObjetivo(o);
    pickPreset(PRESET_DO_OBJETIVO[o] in PRESETS ? PRESET_DO_OBJETIVO[o] : Object.keys(PRESETS).find((k) => PRESETS[k].objetivo === o) ?? PRESET_INICIAL);
  };
  const presetsDoObjetivo = useMemo(() => Object.entries(PRESETS).filter(([, p]) => p.objetivo === objetivo), [objetivo]);
  const produto = objetivo === "produto";

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <input type="hidden" name="preset" value={preset} />
      <input type="hidden" name="style" value={style} />
      <input type="hidden" name="tier" value={tier} />
      <input type="hidden" name="engine" value={tier === "filme" ? engine : ""} />
      <input type="hidden" name="aspect" value={aspect} />
      <input type="hidden" name="duration_s" value={d} />
      <div className="space-y-6">
        <Card className="space-y-4">
          <h2 className="font-semibold">1. O que você quer fazer?</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {OBJETIVOS.map((o) => (
              <button type="button" key={o.id} onClick={() => pickObjetivo(o.id)} className={cx("rounded-xl border p-3 text-left", o.id === objetivo ? "border-coral bg-coral/10" : "border-white/10 hover:border-white/30")}>
                <p className="font-semibold">{o.label}</p>
                <p className="mt-1 line-clamp-3 text-xs text-paper/60">{o.descricao}</p>
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold">2. Fórmula do roteiro</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {presetsDoObjetivo.map(([k, p]) => (
              <button type="button" key={k} onClick={() => pickPreset(k)} className={cx("rounded-xl border p-3 text-left", k === preset ? "border-coral bg-coral/10" : "border-white/10 hover:border-white/30")}>
                <p className="font-semibold">{p.label}</p>
                <p className="mt-1 line-clamp-2 text-xs text-paper/60">{p.descricao}</p>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {PRESETS[preset].atos.map((a) => <span key={a.id} className="rounded-full bg-white/5 px-2 py-0.5 text-paper/70">{a.nome} · {Math.round(a.proporcao * 100)}%</span>)}
          </div>
          <Field label={produto ? "O que é o seu negócio ou produto?" : "Tema / ideia"} hint={`Exemplo: ${PRESETS[preset].exemplo_tema}`}>
            <textarea name="topic" required rows={3} value={topic} onChange={(ev) => setTopic(ev.target.value)} className={inputCls} placeholder={PRESETS[preset].exemplo_tema} />
          </Field>
          <Field
            label={produto ? "Prints do produto (até 3 imagens)" : "Imagens de referência (opcional, até 3)"}
            hint={produto ? "Fotos do produto, do cardápio, da fachada ou do perfil. A IA usa as cores e a embalagem reais — a marca não é inventada." : "Se quiser, mande imagens do personagem ou do cenário que você tem em mente."}
          >
            <input type="file" name="refs" multiple accept="image/jpeg,image/png,image/webp" className={cx(inputCls, "file:mr-3 file:rounded-full file:border-0 file:bg-coral/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-coral")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Título provisório (opcional)"><input name="title" className={inputCls} /></Field>
            <Field label="Canal">
              <select name="channel_id" defaultValue={ch?.id ?? ""} className={inputCls}>
                <option value="">Sem canal</option>
                {channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold">3. Acabamento</h2>
          <div className="space-y-4">
            {FAMILIAS.map((f) => (
              <div key={f.id}>
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-sm font-semibold">{f.label}</p>
                  <p className="text-xs text-paper/50">{f.descricao}</p>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {Object.entries(ESTILOS).filter(([, s]) => s.familia === f.id).map(([k, s]) => (
                    <button type="button" key={k} onClick={() => { setStyle(k); setAspect(s.formato_padrao); }} className={cx("overflow-hidden rounded-xl border text-left", k === style ? "border-coral ring-2 ring-coral/40" : "border-white/10 hover:border-white/30")}>
                      <div className="relative aspect-video"><Image src={STYLE_IMG[k]} alt="" fill sizes="160px" className="object-cover" /></div>
                      <p className="p-2 text-xs font-medium leading-tight">{s.label}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-paper/60">Formato:</span>
            {(["9:16", "16:9"] as const).map((a) => (
              <button type="button" key={a} onClick={() => setAspect(a)} className={cx("rounded-full border px-3 py-1", a === aspect ? "border-coral bg-coral/15" : "border-white/10")}>{a === "16:9" ? "16:9 YouTube" : "9:16 Shorts/Reels"}</button>
            ))}
          </div>
          <Field label="Voz"><select name="voice" defaultValue={ch?.voice ?? "pt-BR-AntonioNeural"} className={inputCls}>{VOZES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></Field>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold">4. Nível de produção e duração</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            {TIER_IDS.map((t) => (
              <button type="button" key={t} onClick={() => setTier(t)} className={cx("rounded-xl border p-3 text-left", t === tier ? "border-coral bg-coral/10" : "border-white/10 hover:border-white/30")}>
                <p className="font-semibold">{PRICING.tiers[t].label}</p>
                <p className="mt-1 line-clamp-3 text-xs text-paper/60">{PRICING.tiers[t].resumo}</p>
              </button>
            ))}
          </div>
          {tier === "filme" && (
            <div className="grid gap-2 sm:grid-cols-2">
              {PRICING.tiers.filme.motores.map((m) => {
                const mm = PRICING.motores_video[m];
                return (
                  <button type="button" key={m} onClick={() => setEngine(m)} className={cx("rounded-xl border p-3 text-left text-sm", m === engine ? "border-gold bg-gold/10" : "border-white/10 hover:border-white/30")}>
                    <p className="font-semibold">{mm.label}</p><p className="text-xs text-paper/60">{mm.nota}</p>
                  </button>
                );
              })}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {DURS.filter((s) => s <= max).map((s) => (
              <button type="button" key={s} onClick={() => setDur(s)} className={cx("rounded-full border px-3 py-1 text-sm", s === d ? "border-coral bg-coral/15" : "border-white/10 text-paper/70")}>{fmtDur(s)}</button>
            ))}
          </div>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <Card className="space-y-3">
          <p className="text-sm text-paper/60">Este vídeo usa</p>
          <p className="font-serif text-5xl font-bold italic">{e.credits.toLocaleString("pt-BR")}</p>
          <p className="text-xs text-paper/50">créditos do seu plano · {e.shots} cenas{e.clipSeconds ? ` · ${e.clipSeconds}s de IA` : ""}</p>
          <p className="rounded-xl bg-white/5 p-3 text-xs text-paper/60">
            O roteiro custa só {e.lines[0].creditos} créditos. A produção reserva {e.reserve.toLocaleString("pt-BR")} e devolve o que sobrar.
          </p>
          <details className="text-xs text-paper/50">
            <summary className="cursor-pointer select-none py-1">Ver o que compõe</summary>
            <ul className="mt-2 space-y-1">
              {e.lines.map((l) => <li key={l.item} className="flex justify-between gap-2"><span>{l.item}</span><span className="tabular-nums">{l.creditos.toLocaleString("pt-BR")}</span></li>)}
            </ul>
            <p className="mt-2">Equivalente a até {formatBRL(e.credits * maxCreditPriceBRL())} no plano mais caro por crédito.</p>
          </details>
          <div className="flex justify-between rounded-xl bg-ink p-3 text-sm"><span>Seu saldo</span><b>{saldo.toLocaleString("pt-BR")}</b></div>
          {falta && <p className="text-xs text-gold">Saldo insuficiente para produzir; dá para escrever o roteiro e comprar créditos depois.</p>}
          {state.erro && <p className="text-sm text-alert">{state.erro}</p>}
          <Button disabled={pending || topic.trim().length < 3} className="w-full py-3">{pending ? "Criando…" : `Escrever roteiro (${e.lines[0].creditos} créditos)`}</Button>
        </Card>
      </aside>
    </form>
  );
}
