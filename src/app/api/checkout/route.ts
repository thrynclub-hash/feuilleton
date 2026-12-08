import type { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPreapproval, createPreference } from "@/lib/mercadopago";
import { findProduct } from "@/lib/catalog";
import { errorResponse, json } from "@/lib/http";
import { demoMode } from "@/lib/env";

const Body = z.object({ produto: z.string().min(2).max(40) });

// Cria o checkout no Mercado Pago (Pix + cartão para pacotes; assinatura no cartão para planos).
// O preço e os créditos vêm do servidor (config/pricing.json), nunca do navegador.
export async function POST(req: NextRequest) {
  if (demoMode()) return json({ erro: "Modo demonstração: pagamentos desligados." }, 409);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ erro: "Produto inválido." }, 400);
  const product = findProduct(parsed.data.produto);
  if (!product) return json({ erro: "Produto inválido." }, 400);
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return json({ erro: "Entre na sua conta." }, 401);
    const admin = createAdminClient();
    const { data: allowed } = await admin.rpc("rate_limit_hit", { p_user: auth.user.id, p_bucket: "checkout", p_max: 15, p_window_s: 3600 });
    if (!allowed) return json({ erro: "Muitas tentativas. Tente mais tarde." }, 429);
    const { data: checkout, error } = await admin.from("checkouts").insert({
      user_id: auth.user.id, product_code: product.codigo, kind: product.tipo === "plano" ? "plan" : "pack",
      provider: "mercadopago", amount_brl: product.preco_brl, credits: product.creditos,
    }).select("id").single();
    if (error) throw error;
    const title = `Feuilleton: ${product.nome} (${product.creditos.toLocaleString("pt-BR")} créditos)`;
    const mp = product.tipo === "plano"
      ? await createPreapproval({ checkoutId: checkout.id, reason: title, priceBRL: product.preco_brl, email: auth.user.email ?? "" })
      : await createPreference({ checkoutId: checkout.id, title, priceBRL: product.preco_brl, email: auth.user.email });
    await admin.from("checkouts").update({ provider_ref: mp.id }).eq("id", checkout.id);
    if (product.tipo === "plano") {
      await admin.from("subscriptions").upsert({ user_id: auth.user.id, provider: "mercadopago", provider_sub_id: mp.id, plan_code: product.codigo, status: "pending" },
        { onConflict: "provider,provider_sub_id" });
    }
    return json({ url: mp.init_point });
  } catch (e) {
    return errorResponse(e);
  }
}
