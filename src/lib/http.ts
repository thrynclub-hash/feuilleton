import { NextResponse } from "next/server";
import { NotConfiguredError } from "./supabase/admin";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

const DB_ERRORS: Record<string, [number, string]> = {
  saldo_insuficiente: [402, "Saldo insuficiente. Compre créditos para continuar."],
  muitos_jobs_em_andamento: [429, "Você já tem produções em andamento. Aguarde terminar."],
  limite_por_hora: [429, "Limite de produções por hora atingido. Tente mais tarde."],
  job_acima_do_limite: [400, "Este vídeo passa do limite por produção. Reduza a duração ou escolha outro motor."],
  projeto_nao_encontrado: [404, "Projeto não encontrado."],
  job_ja_iniciado: [409, "Essa produção já começou e não pode ser cancelada."],
};

/** Converte erros conhecidos em respostas amigáveis, sem vazar detalhes internos. */
export function errorResponse(e: unknown) {
  if (e instanceof NotConfiguredError) return json({ erro: `${e.service} não configurado. Veja o LEIA-ME.`, nao_configurado: e.service }, 503);
  const msg = typeof e === "object" && e && "message" in e ? String((e as { message: string }).message) : "";
  for (const [k, [status, text]] of Object.entries(DB_ERRORS)) if (msg.includes(k)) return json({ erro: text, codigo: k }, status);
  console.error("[feuilleton]", msg || e);
  return json({ erro: "Algo deu errado. Tente de novo em instantes." }, 500);
}
