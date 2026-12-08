import "server-only";
import { serverEnv, publicEnv } from "./env";
import { NotConfiguredError } from "./supabase/admin";

const API = "https://api.mercadopago.com";

async function mp<T>(path: string, init: RequestInit & { idempotencyKey?: string } = {}): Promise<T> {
  const token = serverEnv().mpAccessToken;
  if (!token) throw new NotConfiguredError("Mercado Pago");
  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  if (init.idempotencyKey) headers["X-Idempotency-Key"] = init.idempotencyKey;
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${API}${path}`, { ...init, headers, cache: "no-store" });
    if (res.ok) return (await res.json()) as T;
    last = new Error(`Mercado Pago respondeu ${res.status}`);
    if (res.status < 500 && res.status !== 429) break;
    await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
  }
  throw last;
}

/** Checkout Pro (Pix + cartão) para um pacote avulso. external_reference = id do checkout no banco. */
export async function createPreference(o: { checkoutId: string; title: string; priceBRL: number; email?: string | null }) {
  const site = publicEnv.siteUrl;
  return mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    idempotencyKey: `pref-${o.checkoutId}`,
    body: JSON.stringify({
      items: [{ id: o.checkoutId, title: o.title, quantity: 1, unit_price: Number(o.priceBRL.toFixed(2)), currency_id: "BRL" }],
      payer: o.email ? { email: o.email } : undefined,
      external_reference: o.checkoutId,
      notification_url: `${site}/api/webhooks/mercadopago`,
      back_urls: { success: `${site}/app/creditos?pagamento=ok`, pending: `${site}/app/creditos?pagamento=pendente`, failure: `${site}/app/creditos?pagamento=erro` },
      auto_return: "approved",
      statement_descriptor: "FEUILLETON",
      payment_methods: { installments: 1, excluded_payment_types: [{ id: "ticket" }] },
    }),
  });
}

/** Assinatura mensal (cartão) para os planos. */
export async function createPreapproval(o: { checkoutId: string; reason: string; priceBRL: number; email: string }) {
  const site = publicEnv.siteUrl;
  return mp<{ id: string; init_point: string }>("/preapproval", {
    method: "POST",
    idempotencyKey: `sub-${o.checkoutId}`,
    body: JSON.stringify({
      reason: o.reason,
      external_reference: o.checkoutId,
      payer_email: o.email,
      back_url: `${site}/app/creditos?assinatura=ok`,
      notification_url: `${site}/api/webhooks/mercadopago`,
      auto_recurring: { frequency: 1, frequency_type: "months", transaction_amount: Number(o.priceBRL.toFixed(2)), currency_id: "BRL" },
      status: "pending",
    }),
  });
}

export interface MpPayment {
  id: number; status: string; status_detail?: string; external_reference?: string | null;
  transaction_amount?: number; payer?: { email?: string | null };
  metadata?: Record<string, unknown>;
}
export const getPayment = (id: string) => mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
export const getPreapproval = (id: string) =>
  mp<{ id: string; status: string; external_reference?: string; payer_email?: string }>(`/preapproval/${encodeURIComponent(id)}`);
export const getAuthorizedPayment = (id: string) =>
  mp<{ id: number; preapproval_id: string; status: string; transaction_amount?: number; payment?: { id: number; status: string } }>(
    `/authorized_payments/${encodeURIComponent(id)}`,
  );
