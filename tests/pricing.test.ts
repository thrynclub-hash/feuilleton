import { describe, expect, it } from "vitest";
import { estimate, marginOf, unitMargins, minCreditPriceBRL, engineFor } from "@/lib/pricing";
import { PRICING, ESTILOS, TIER_IDS, PRESETS } from "@/lib/catalog";
import fixtures from "./fixtures/estimativas.json";

describe("preços e créditos", () => {
  it("toda unidade tem margem ≥ 3x no pacote mais barato por crédito", () => {
    for (const u of unitMargins()) expect(u.margem, u.item).toBeGreaterThanOrEqual(PRICING.margem_minima);
  });

  it("margem ≥ 3x mesmo depois da taxa do cartão", () => {
    const fee = PRICING.taxas_pagamento.mercadopago_cartao_na_hora;
    for (const u of unitMargins()) expect(u.margem * (1 - fee), u.item).toBeGreaterThanOrEqual(2.85);
  });

  it("todo vídeo estimado fica ≥ 3x", () => {
    for (const tier of TIER_IDS) {
      for (const style of Object.keys(ESTILOS)) {
        const engines = PRICING.tiers[tier].motores.length ? PRICING.tiers[tier].motores : [null];
        for (const engine of engines) {
          for (const d of [30, 60, 600]) {
            const e = estimate({ tier, style, engine, durationS: d });
            expect(marginOf(e), `${tier}/${style}/${engine}/${d}`).toBeGreaterThanOrEqual(3);
          }
        }
      }
    }
  });

  it("estilos mais caros custam mais", () => {
    const c = (tier: (typeof TIER_IDS)[number], engine?: string) =>
      estimate({ tier, style: "lofi_webcomic", durationS: 600, engine }).credits;
    expect(c("narrado")).toBeLessThan(c("vivo"));
    expect(c("vivo")).toBeLessThan(c("destaques"));
    expect(c("destaques")).toBeLessThan(c("filme", "veo31_lite"));
    expect(c("filme", "veo31_lite")).toBeLessThan(c("filme", "veo31_fast"));
    expect(c("filme", "veo31_fast")).toBeLessThan(c("filme", "seedance25"));
  });

  it("motor inválido cai no padrão do estilo", () => {
    expect(engineFor("filme", "nao-existe")).toBe("veo31_fast");
    expect(engineFor("narrado", "veo31")).toBeNull();
  });

  it("respeita a duração máxima do tier", () => {
    expect(estimate({ tier: "filme", style: "animacao_3d", durationS: 99999 }).durationS).toBe(600);
  });

  it("preço mínimo por crédito é o do maior pacote/plano", () => {
    expect(minCreditPriceBRL()).toBeCloseTo(1199 / 15000, 5);
  });

  it("presets apontam para estilos existentes e atos somam 100%", () => {
    for (const [id, p] of Object.entries(PRESETS)) {
      expect(ESTILOS[p.estilo_padrao], id).toBeTruthy();
      const s = p.atos.reduce((a, x) => a + x.proporcao, 0);
      expect(Math.abs(s - 1), id).toBeLessThan(0.001);
    }
  });

  it("bate com as estimativas de referência (mesmas do worker em Python)", () => {
    for (const f of fixtures as { input: Parameters<typeof estimate>[0]; credits: number; usd: number }[]) {
      const e = estimate(f.input);
      expect(e.credits, JSON.stringify(f.input)).toBe(f.credits);
      expect(e.usd).toBeCloseTo(f.usd, 3);
    }
  });
});
