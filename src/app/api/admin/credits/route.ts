import type { NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { errorResponse, json } from "@/lib/http";

const Body = z.object({ email: z.string().email().optional(), userId: z.string().uuid().optional(), delta: z.number().int().min(-1_000_000).max(1_000_000).refine((n) => n !== 0), motivo: z.string().min(3).max(200) });

// Admin adiciona/remove créditos. A função no banco confere se quem chama é admin (profiles.role).
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ erro: "Dados inválidos." }, 400);
  try {
    const supabase = await createClient();
    const { data: me } = await supabase.auth.getUser();
    if (!me.user) return json({ erro: "Entre na sua conta." }, 401);
    const { data: isAdmin } = await supabase.rpc("is_admin", { p_uid: me.user.id });
    if (!isAdmin) return json({ erro: "Apenas administradores." }, 403);
    let userId = parsed.data.userId;
    if (!userId && parsed.data.email) {
      const { createAdminClient } = await import("@/lib/supabase/admin");
      const { data } = await createAdminClient().rpc("user_id_by_email", { p_email: parsed.data.email });
      userId = data ?? undefined;
    }
    if (!userId) return json({ erro: "Usuário não encontrado." }, 404);
    const { data, error } = await supabase.rpc("admin_adjust_credits", { p_user: userId, p_delta: parsed.data.delta, p_note: parsed.data.motivo });
    if (error) throw error;
    return json({ saldo: data });
  } catch (e) {
    return errorResponse(e);
  }
}
