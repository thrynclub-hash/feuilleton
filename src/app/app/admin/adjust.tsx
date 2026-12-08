"use client";
import { useState } from "react";
import { Button, Field, inputCls } from "@/components/ui";

export function AdjustCredits() {
  const [email, setEmail] = useState("");
  const [delta, setDelta] = useState(100);
  const [motivo, setMotivo] = useState("Cortesia");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/admin/credits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, delta, motivo }) });
      const d = await r.json().catch(() => ({}));
      setMsg(r.ok ? `Feito. Novo saldo: ${Number(d.saldo).toLocaleString("pt-BR")}` : d.erro ?? "Falhou.");
    } finally { setBusy(false); }
  };
  return (
    <div className="space-y-3">
      <Field label="E-mail do cliente"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" className={inputCls} /></Field>
      <Field label="Créditos (negativo para remover)"><input value={delta} onChange={(e) => setDelta(Number(e.target.value))} type="number" className={inputCls} /></Field>
      <Field label="Motivo (fica no extrato)"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} className={inputCls} /></Field>
      <Button disabled={busy || !email || !delta || motivo.length < 3} onClick={go}>{busy ? "Aplicando…" : "Aplicar"}</Button>
      {msg && <p className="text-sm text-paper/70">{msg}</p>}
    </div>
  );
}
