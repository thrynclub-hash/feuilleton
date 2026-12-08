// Quanto reservar (teto) para cada tipo de job. O worker cobra o uso real e o resto volta para o saldo.
import { PRICING, type TierId } from "./catalog";
import { estimate, engineFor, clipDuration } from "./pricing";

export type JobKind = "script" | "produce" | "regen_image" | "regen_clip" | "render";
export interface ProjectForCost {
  tier: TierId; style: string; engine: string | null; duration_s: number; characters?: unknown[] | null;
}

export function jobMaxCredits(kind: JobKind, p: ProjectForCost, opts: { shotSeconds?: number } = {}): number {
  const u = PRICING.unidades;
  const characters = Array.isArray(p.characters) ? Math.max(1, p.characters.length) : 1;
  switch (kind) {
    case "script":
      return Math.ceil(p.duration_s / 600) * u.roteiro.creditos;
    case "produce": {
      const e = estimate({ tier: p.tier, style: p.style, engine: p.engine, durationS: p.duration_s, characters });
      const scriptPart = Math.ceil(p.duration_s / 600) * u.roteiro.creditos; // roteiro já foi cobrado no job 'script'
      return Math.ceil((e.credits - scriptPart) * PRICING.reserva_extra);
    }
    case "regen_image":
      return u.imagem.creditos;
    case "regen_clip": {
      const eng = engineFor(p.tier, p.engine);
      if (!eng) return 0;
      const d = clipDuration(eng, opts.shotSeconds ?? 4);
      return d * PRICING.motores_video[eng].creditos_s;
    }
    case "render": {
      // remontagem: render + teto de narração (só é cobrada a fala que mudou; o resto vem do cache e volta para o saldo)
      const render = Math.ceil((p.duration_s / 60) * PRICING.tiers[p.tier].render_fator) * u.render_minuto.creditos;
      const tts = Math.ceil((p.duration_s * PRICING.chars_por_segundo_narracao) / 1000) * u.tts_mil_caracteres.creditos;
      return render + tts;
    }
  }
}
