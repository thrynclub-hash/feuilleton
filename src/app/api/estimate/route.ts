import type { NextRequest } from "next/server";
import { estimate } from "@/lib/pricing";
import { TIER_IDS, type TierId } from "@/lib/catalog";
import { json } from "@/lib/http";

// Estimativa pública (a calculadora da landing e o editor usam). Não acessa banco.
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const tier = (q.get("tier") ?? "narrado") as TierId;
  if (!TIER_IDS.includes(tier)) return json({ erro: "Estilo inválido." }, 400);
  try {
    const e = estimate({ tier, style: q.get("style") ?? "lofi_webcomic", engine: q.get("engine"), durationS: Number(q.get("duration") ?? 60), characters: Number(q.get("characters") ?? 1) });
    return json(e);
  } catch (err) {
    return json({ erro: (err as Error).message }, 400);
  }
}
