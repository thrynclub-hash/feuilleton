import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv, serverEnv } from "../env";

/** Cliente de serviço (ignora RLS). Só no servidor, só para fila, pagamentos e links assinados. */
export function createAdminClient() {
  const key = serverEnv().supabaseSecret;
  if (!publicEnv.supabaseUrl || !key) throw new NotConfiguredError("Supabase (chave secreta)");
  return createClient(publicEnv.supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export class NotConfiguredError extends Error {
  constructor(public service: string) {
    super(`${service} não configurado`);
  }
}
