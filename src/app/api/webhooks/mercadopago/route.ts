import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthorizedPayment, getPayment, getPreapproval } from "@/lib/mercadopago";
import { verifyMercadoPago } from "@/lib/webhooks";
import { findProduct } from "@/lib/catalog";
import { serverEnv } from "@/lib/env";
import { json } from "@/lib/http";

const APPROVED = new Set(["approved"]);
const REVERSED = new Set(["refunded", "charged_back", "cancelled_after_approval"]);

// Webhook do Mercado Pago. 1) confere a assinatura (x-signature); 2) busca o pagamento na API com o nosso token
// (nunca confia no corpo); 3) credita de forma idempotente (o mesmo pagamento nunca credita 2x).
export async function POST(req: NextRequest) {
  const raw = await req.text();
  let body: { type?: string; topic?: string; action?: string; data?: { id?: string | number } } = {};
  try { body = JSON.parse(raw || "{}"); } catch { /* corpo vazio em alguns avisos */ }
  const q = req.nextUrl.searchParams;
  const dataId = q.get("data.id") ?? q.get("id") ?? (body.data?.id != null ? String(body.data.id) : null);
  const check = verifyMercadoPago({
    xSignature: req.headers.get("x-signature"), xRequestId: req.headers.get("x-request-id"), dataId,
    secret: serverEnv().mpWebhookSecret, toleranceSeconds: 60 * 60 * 24,
  });
  if (!check.ok) return json({ erro: "assinatura inválida", motivo: check.reason }, 401);
  const topic = body.type ?? body.topic ?? q.get("type") ?? q.get("topic") ?? "";
  if (!dataId) return json({ ok: true, ignorado: "sem id" });
  try {
    const admin = createAdminClient();
    if (topic === "payment") {
      const p = await getPayment(dataId);
      const { data: checkout } = p.external_reference
        ? await admin.from("checkouts").select("id, user_id, product_code, credits, amount_brl").eq("id", p.external_reference).maybeSingle()
        : { data: null };
      if (REVERSED.has(p.status)) {
        await admin.rpc("payment_reverse", { p_provider: "mercadopago", p_payment_id: String(p.id), p_status: p.status, p_raw: p });
        return json({ ok: true, estorno: true });
      }
      if (!checkout) return json({ ok: true, ignorado: "pagamento sem checkout do Feuilleton" });
      // confere valor pago × valor do produto (evita crédito com valor adulterado)
      const paidOk = Math.abs(Number(p.transaction_amount ?? 0) - Number(checkout.amount_brl)) < 0.01;
      const { data: credited, error } = await admin.rpc("payment_upsert_and_credit", {
        p_provider: "mercadopago", p_payment_id: String(p.id), p_user: checkout.user_id, p_status: p.status,
        p_approved: APPROVED.has(p.status) && paidOk, p_credits: checkout.credits, p_amount: p.transaction_amount ?? null,
        p_product: checkout.product_code, p_checkout: checkout.id, p_reason: "purchase", p_raw: p, p_email: p.payer?.email ?? null,
      });
      if (error) throw error;
      return json({ ok: true, creditado: credited });
    }
    if (topic === "subscription_preapproval") {
      const s = await getPreapproval(dataId);
      await admin.from("subscriptions").update({ status: s.status }).eq("provider", "mercadopago").eq("provider_sub_id", s.id);
      return json({ ok: true });
    }
    if (topic === "subscription_authorized_payment") {
      const ap = await getAuthorizedPayment(dataId);
      const { data: sub } = await admin.from("subscriptions").select("user_id, plan_code").eq("provider", "mercadopago").eq("provider_sub_id", ap.preapproval_id).maybeSingle();
      const plan = sub ? findProduct(sub.plan_code) : null;
      if (!sub || !plan) return json({ ok: true, ignorado: "assinatura desconhecida" });
      const status = ap.payment?.status ?? ap.status;
      const { error } = await admin.rpc("payment_upsert_and_credit", {
        p_provider: "mercadopago", p_payment_id: `sub-${ap.id}`, p_user: sub.user_id, p_status: status,
        p_approved: status === "approved" || status === "processed", p_credits: plan.creditos, p_amount: ap.transaction_amount ?? plan.preco_brl,
        p_product: plan.codigo, p_checkout: null, p_reason: "subscription", p_raw: ap, p_email: null,
      });
      if (error) throw error;
      return json({ ok: true });
    }
    return json({ ok: true, ignorado: topic || "tópico vazio" });
  } catch (e) {
    console.error("[mercadopago webhook]", (e as Error).message);
    return json({ erro: "falha temporária" }, 500); // 5xx faz o Mercado Pago reenviar
  }
}
