"use client";
import { useState } from "react";
import { Button } from "@/components/ui";

export function BuyButton({ produto, label, destaque }: { produto: string; label: string; destaque?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const buy = async () => {
    setBusy(true); setErro(null);
    try {
      const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ produto }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.url) window.location.href = d.url;
      else setErro(d.erro ?? "Não foi possível abrir o pagamento.");
    } finally { setBusy(false); }
  };
  return (
    <div className="mt-4 space-y-1">
      <Button variant={destaque ? "primary" : "outline"} className="w-full" disabled={busy} onClick={buy}>{busy ? "Abrindo…" : label}</Button>
      {erro && <p className="text-xs text-alert">{erro}</p>}
    </div>
  );
}
