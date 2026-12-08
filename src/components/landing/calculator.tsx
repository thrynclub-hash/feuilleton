"use client";
import { useMemo, useState } from "react";
import { ESTILOS, PRICING, TIER_IDS, type TierId } from "@/lib/catalog";
import { estimate, maxCreditPriceBRL, minCreditPriceBRL, formatBRL } from "@/lib/pricing";
import { cx } from "../ui";

const DURS = [{ s: 45, l: "45 s (Short)" }, { s: 60, l: "1 min" }, { s: 300, l: "5 min" }, { s: 600, l: "10 min" }, { s: 1200, l: "20 min" }];

export function Calculator() {
  const [tier, setTier] = useState<TierId>("vivo");
  const [style, setStyle] = useState("lofi_webcomic");
  const [dur, setDur] = useState(600);
  const [engine, setEngine] = useState<string>(PRICING.tiers.filme.motor_padrao ?? "veo31_fast");
  const e = useMemo(() => estimate({ tier, style, durationS: dur, engine: tier === "filme" ? engine : undefined }), [tier, style, dur, engine]);
  const max = PRICING.tiers[tier].duracao_max_s;
  return (
    <div className="grid gap-6 rounded-3xl border border-white/10 bg-ink-2 p-6 md:grid-cols-5 md:p-8">
      <div className="space-y-5 md:col-span-3">
        <div>
          <p className="mb-2 text-sm font-semibold text-paper/80">Estilo de produção</p>
          <div className="flex flex-wrap gap-2">
            {TIER_IDS.map((t) => (
              <button key={t} onClick={() => setTier(t)} className={cx("rounded-full border px-4 py-1.5 text-sm", t === tier ? "border-coral bg-coral/15 text-paper" : "border-white/10 text-paper/70 hover:border-white/30")}>
                {PRICING.tiers[t].label}
              </button>
            ))}
          </div>
        </div>
        {tier === "filme" && (
          <div>
            <p className="mb-2 text-sm font-semibold text-paper/80">Motor de vídeo</p>
            <div className="flex flex-wrap gap-2">
              {PRICING.tiers.filme.motores.map((m) => (
                <button key={m} onClick={() => setEngine(m)} className={cx("rounded-full border px-3 py-1.5 text-xs", m === engine ? "border-gold bg-gold/15 text-paper" : "border-white/10 text-paper/70 hover:border-white/30")}>
                  {PRICING.motores_video[m].label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="mb-2 text-sm font-semibold text-paper/80">Visual</p>
          <select value={style} onChange={(ev) => setStyle(ev.target.value)} className="w-full rounded-xl border border-white/10 bg-ink px-3 py-2 text-sm">
            {Object.entries(ESTILOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-paper/80">Duração</p>
          <div className="flex flex-wrap gap-2">
            {DURS.filter((d) => d.s <= max).map((d) => (
              <button key={d.s} onClick={() => setDur(d.s)} className={cx("rounded-full border px-4 py-1.5 text-sm", d.s === dur ? "border-coral bg-coral/15" : "border-white/10 text-paper/70 hover:border-white/30")}>{d.l}</button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-col justify-between rounded-2xl bg-ink p-5 md:col-span-2">
        <div>
          <p className="text-sm text-paper/60">Este vídeo custa</p>
          <p className="font-serif text-5xl font-bold italic text-paper">{e.credits.toLocaleString("pt-BR")}</p>
          <p className="text-sm text-paper/60">créditos ≈ {formatBRL(e.credits * minCreditPriceBRL())} a {formatBRL(e.credits * maxCreditPriceBRL())}</p>
        </div>
        <ul className="mt-4 space-y-1.5 text-xs text-paper/65">
          {e.lines.map((l) => (
            <li key={l.item} className="flex justify-between gap-3"><span>{l.item}</span><span className="tabular-nums text-paper/85">{l.creditos.toLocaleString("pt-BR")}</span></li>
          ))}
        </ul>
        <p className="mt-4 text-[11px] text-paper/40">{e.shots} cenas{e.clipSeconds ? ` · ${e.clipSeconds}s de clipes de IA` : ""}. Você vê o custo antes de gerar; o que não for usado volta para o saldo.</p>
      </div>
    </div>
  );
}
