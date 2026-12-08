import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseKiwifyProducts, verifyKiwify } from "@/lib/webhooks";
import { findProduct } from "@/lib/catalog";
import { serverEnv } from "@/lib/env";
import { json } from "@/lib/http";

interface KiwifyEvent {
  order_id?: string; order_status?: string; webhook_event_type?: string;
  Product?: { product_id?: string; product_name?: string };
  Customer?: { email?: string };
  Commissions?: { charge_amount?: string | number; product_base_price?: string | number };
  Subscription?: { id?: string };
}
const APPROVED_EVENTS = new Set(["order_approved", "subscription_renewed"]);
const REVERSED_EVENTS = new Set(["order_refunded", "chargeback"]);

// Adaptador da Kiwify (bônus): HMAC-SHA1 do corpo cru com o token do webhook. Credita pelo e-mail do comprador;
// se a pessoa ainda não tem conta, os créditos entram quando ela se cadastrar com o mesmo e-mail.
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const env = serverEnv();
  if (!verifyKiwify(raw, req.nextUrl.searchParams.get("signature"), env.kiwifyToken)) return json({ erro: "assinatura inválida" }, 401);
  let ev: KiwifyEvent;
  try { ev = JSON.parse(raw); } catch { return json({ erro: "corpo inválido" }, 400); }
  const type = ev.webhook_event_type ?? "";
  const orderId = ev.order_id;
  if (!orderId) return json({ ok: true, ignorado: "sem pedido" });
  try {
    const admin = createAdminClient();
    if (REVERSED_EVENTS.has(type)) {
      await admin.rpc("payment_reverse", { p_provider: "kiwify", p_payment_id: orderId, p_status: type, p_raw: ev });
      return json({ ok: true, estorno: true });
    }
    if (!APPROVED_EVENTS.has(type)) return json({ ok: true, ignorado: type });
    const code = parseKiwifyProducts(env.kiwifyProducts)[ev.Product?.product_id ?? ""];
    const product = code ? findProduct(code) : null;
    if (!product) return json({ ok: true, ignorado: "produto não mapeado em KIWIFY_PRODUCTS" });
    const email = (ev.Customer?.email ?? "").toLowerCase();
    const { data: userId } = email ? await admin.rpc("user_id_by_email", { p_email: email }) : { data: null };
    const paymentId = type === "subscription_renewed" ? `${orderId}:${ev.Subscription?.id ?? ""}` : orderId;
    const amount = Number(ev.Commissions?.charge_amount ?? 0) / 100 || null; // a Kiwify envia centavos
    const { data: credited, error } = await admin.rpc("payment_upsert_and_credit", {
      p_provider: "kiwify", p_payment_id: paymentId, p_user: userId ?? null, p_status: ev.order_status ?? type,
      p_approved: true, p_credits: product.creditos, p_amount: amount, p_product: product.codigo, p_checkout: null,
      p_reason: product.tipo === "plano" ? "subscription" : "purchase", p_raw: ev, p_email: email || null,
    });
    if (error) throw error;
    return json({ ok: true, creditado: credited, aguardando_cadastro: !userId });
  } catch (e) {
    console.error("[kiwify webhook]", (e as Error).message);
    return json({ erro: "falha temporária" }, 500);
  }
}
