import { describe, expect, it } from "vitest";
import { jobMaxCredits } from "@/lib/job-cost";
import { estimate } from "@/lib/pricing";
import { PRICING } from "@/lib/catalog";

const p = { tier: "filme" as const, style: "animacao_3d", engine: "veo31_fast", duration_s: 60, characters: [] };

describe("teto de créditos por job", () => {
  it("roteiro cobra só o roteiro", () => expect(jobMaxCredits("script", p)).toBe(PRICING.unidades.roteiro.creditos));
  it("produção reserva a estimativa + folga, sem o roteiro", () => {
    const e = estimate({ tier: "filme", style: "animacao_3d", engine: "veo31_fast", durationS: 60 });
    const r = jobMaxCredits("produce", p);
    expect(r).toBeGreaterThan(e.credits - PRICING.unidades.roteiro.creditos);
    expect(r).toBeLessThanOrEqual(Math.ceil(e.credits * PRICING.reserva_extra));
  });
  it("refazer imagem custa uma imagem", () => expect(jobMaxCredits("regen_image", p)).toBe(PRICING.unidades.imagem.creditos));
  it("refazer clipe usa a duração do motor", () => expect(jobMaxCredits("regen_clip", p, { shotSeconds: 5 })).toBe(6 * 36));
  it("narrado não tem clipe", () => expect(jobMaxCredits("regen_clip", { ...p, tier: "narrado", engine: null })).toBe(0));
  it("nenhum job passa do teto global", () => {
    for (const engine of PRICING.tiers.filme.motores)
      expect(jobMaxCredits("produce", { ...p, engine, duration_s: 600, style: "lofi_webcomic" })).toBeLessThanOrEqual(PRICING.limites.max_creditos_por_job);
  });
});

describe("remontagem", () => {
  it("reserva render + narração (a parte em cache volta para o saldo)", () => {
    const r = jobMaxCredits("render", { tier: "vivo", style: "lofi_webcomic", engine: null, duration_s: 600 });
    expect(r).toBe(Math.ceil(10 * PRICING.tiers.vivo.render_fator) * 4 + Math.ceil((600 * 15) / 1000) * 4);
  });
});
