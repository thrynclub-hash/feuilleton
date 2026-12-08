// Verificação de assinatura dos webhooks (funções puras, testadas em tests/webhooks.test.ts).
import { createHmac, timingSafeEqual } from "node:crypto";

function safeEqualHex(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

/** Mercado Pago: x-signature "ts=...,v1=..." = HMAC-SHA256(secret, "id:{data.id};request-id:{x-request-id};ts:{ts};").
 *  Mesmo algoritmo do SDK oficial (mercadopago/dist/utils/webhook). data.id alfanumérico vai em minúsculas. */
export function verifyMercadoPago(opts: {
  xSignature: string | null; xRequestId: string | null; dataId: string | null; secret: string;
  toleranceSeconds?: number; nowMs?: number;
}): { ok: boolean; reason?: string } {
  if (!opts.secret) return { ok: false, reason: "segredo_nao_configurado" };
  if (!opts.xSignature) return { ok: false, reason: "sem_assinatura" };
  let ts = "", v1 = "";
  for (const part of opts.xSignature.split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim().toLowerCase(), val = part.slice(i + 1).trim();
    if (k === "ts") ts = val;
    if (k === "v1") v1 = val;
  }
  if (!/^\d+$/.test(ts) || !v1) return { ok: false, reason: "assinatura_malformada" };
  const parts: string[] = [];
  const dataId = (opts.dataId ?? "").trim();
  if (dataId) parts.push(`id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId}`);
  if (opts.xRequestId?.trim()) parts.push(`request-id:${opts.xRequestId.trim()}`);
  parts.push(`ts:${ts}`);
  const manifest = parts.join(";") + ";";
  const expected = createHmac("sha256", opts.secret).update(manifest).digest("hex");
  if (!safeEqualHex(expected, v1.toLowerCase())) return { ok: false, reason: "assinatura_invalida" };
  if (opts.toleranceSeconds !== undefined) {
    const now = opts.nowMs ?? Date.now();
    const tsMs = ts.length > 11 ? Number(ts) : Number(ts) * 1000; // aceita segundos ou ms
    if (Math.abs(now - tsMs) / 1000 > opts.toleranceSeconds) return { ok: false, reason: "fora_da_janela" };
  }
  return { ok: true };
}

/** Kiwify: ?signature = HMAC-SHA1(token, corpo cru) em hex minúsculo (docs.kiwify.com.br/api-reference/webhooks/receiving). */
export function verifyKiwify(rawBody: string | Buffer, signature: string | null, token: string): boolean {
  if (!token || !signature) return false;
  const expected = createHmac("sha1", token).update(rawBody).digest("hex");
  return safeEqualHex(expected, signature.trim().toLowerCase());
}

/** Mapa de produtos da Kiwify: KIWIFY_PRODUCTS='{"id-do-produto-na-kiwify":"criador"}' (códigos de config/pricing.json). */
export function parseKiwifyProducts(json: string): Record<string, string> {
  if (!json) return {};
  try {
    const o = JSON.parse(json);
    return o && typeof o === "object" ? (o as Record<string, string>) : {};
  } catch {
    return {};
  }
}
