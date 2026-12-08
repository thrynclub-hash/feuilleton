import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { parseKiwifyProducts, verifyKiwify, verifyMercadoPago } from "@/lib/webhooks";

describe("Kiwify", () => {
  it("bate com o vetor de teste oficial da documentação", () => {
    const body = '{"order_id":"9b1c2d3e-0000-4000-8000-000000000001","order_status":"paid","webhook_event_type":"order_approved"}';
    expect(verifyKiwify(body, "bf18f352a4f981b91dfa3f6d8742a81080ab8c86", "kiwify-token-de-teste")).toBe(true);
  });
  it("recusa corpo alterado, assinatura vazia ou token vazio", () => {
    const body = '{"order_id":"x"}';
    const sig = createHmac("sha1", "tok").update(body).digest("hex");
    expect(verifyKiwify(body, sig, "tok")).toBe(true);
    expect(verifyKiwify(body + " ", sig, "tok")).toBe(false);
    expect(verifyKiwify(body, null, "tok")).toBe(false);
    expect(verifyKiwify(body, sig, "")).toBe(false);
  });
  it("lê o mapa de produtos com segurança", () => {
    expect(parseKiwifyProducts('{"abc":"criador"}')).toEqual({ abc: "criador" });
    expect(parseKiwifyProducts("não é json")).toEqual({});
  });
});

describe("Mercado Pago", () => {
  const secret = "segredo-de-teste";
  const sign = (manifest: string) => createHmac("sha256", secret).update(manifest).digest("hex");
  it("aceita a assinatura no formato do SDK oficial", () => {
    const v1 = sign("id:123456;request-id:req-1;ts:1704908010;");
    expect(verifyMercadoPago({ xSignature: `ts=1704908010,v1=${v1}`, xRequestId: "req-1", dataId: "123456", secret }).ok).toBe(true);
  });
  it("id alfanumérico vai em minúsculas", () => {
    const v1 = sign("id:abc123;request-id:r;ts:1;");
    expect(verifyMercadoPago({ xSignature: `ts=1,v1=${v1}`, xRequestId: "r", dataId: "ABC123", secret }).ok).toBe(true);
  });
  it("recusa assinatura errada, ausente ou malformada", () => {
    expect(verifyMercadoPago({ xSignature: "ts=1,v1=00", xRequestId: "r", dataId: "1", secret }).ok).toBe(false);
    expect(verifyMercadoPago({ xSignature: null, xRequestId: "r", dataId: "1", secret }).reason).toBe("sem_assinatura");
    expect(verifyMercadoPago({ xSignature: "lixo", xRequestId: "r", dataId: "1", secret }).reason).toBe("assinatura_malformada");
    expect(verifyMercadoPago({ xSignature: "ts=1,v1=aa", xRequestId: "r", dataId: "1", secret: "" }).reason).toBe("segredo_nao_configurado");
  });
  it("recusa reenvio muito antigo quando há janela", () => {
    const v1 = sign("id:1;request-id:r;ts:1000;");
    const r = verifyMercadoPago({ xSignature: `ts=1000,v1=${v1}`, xRequestId: "r", dataId: "1", secret, toleranceSeconds: 60, nowMs: 5_000_000 });
    expect(r.reason).toBe("fora_da_janela");
  });
});
