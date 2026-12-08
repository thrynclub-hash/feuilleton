import type { Metadata } from "next";
import { adminOverview, requireAdmin } from "@/lib/data";
import { servicesStatus } from "@/lib/env";
import { PRICING } from "@/lib/catalog";
import { formatBRL, unitMargins } from "@/lib/pricing";
import { Badge, Card } from "@/components/ui";
import { AdjustCredits } from "./adjust";

export const metadata: Metadata = { title: "Admin" };

export default async function Admin() {
  await requireAdmin();
  const o = await adminOverview(30);
  const svc = servicesStatus();
  const custoBRL = (o?.custo_usd ?? 0) * PRICING.usd_brl;
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-4xl font-bold italic">Admin</h1>
        <p className="text-sm text-paper/60">Últimos 30 dias. Custos reais registrados pelo worker em cada chamada aos fornecedores.</p>
      </div>
      {!o ? <Card className="text-sm text-alert">Não foi possível carregar o resumo (confira se sua conta é admin no Supabase).</Card> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Receita", formatBRL(o.receita_brl)],
              ["Custo de IA", `${formatBRL(custoBRL)} (US$ ${o.custo_usd.toFixed(2)})`],
              ["Margem bruta", o.receita_brl ? `${(((o.receita_brl - custoBRL) / o.receita_brl) * 100).toFixed(0)}%` : "—"],
              ["Usuários", o.usuarios.toLocaleString("pt-BR")],
              ["Créditos vendidos", o.creditos_vendidos.toLocaleString("pt-BR")],
              ["Créditos usados", o.creditos_usados.toLocaleString("pt-BR")],
              ["Saldo em carteiras", o.saldo_em_carteiras.toLocaleString("pt-BR")],
              ["Jobs", Object.entries(o.jobs ?? {}).map(([k, v]) => `${k} ${v}`).join(" · ") || "—"],
            ].map(([k, v]) => (
              <Card key={k}><p className="text-xs text-paper/50">{k}</p><p className="mt-1 text-xl font-semibold">{v}</p></Card>
            ))}
          </div>
          <Card className="overflow-x-auto p-0">
            <h2 className="p-4 font-semibold">Custo por fornecedor</h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-paper/50"><tr><th className="px-4 py-2">Fornecedor</th><th className="px-4 py-2">Modelo</th><th className="px-4 py-2 text-right">Uso</th><th className="px-4 py-2 text-right">Custo</th><th className="px-4 py-2 text-right">Créditos</th><th className="px-4 py-2 text-right">Margem</th></tr></thead>
              <tbody>
                {o.por_fornecedor.map((r) => {
                  const custo = r.custo_usd * PRICING.usd_brl;
                  const receita = r.creditos * (PRICING.pacotes[PRICING.pacotes.length - 1].preco_brl / PRICING.pacotes[PRICING.pacotes.length - 1].creditos);
                  return (
                    <tr key={r.provider + r.model} className="border-t border-white/5">
                      <td className="px-4 py-2">{r.provider}</td><td className="px-4 py-2 text-paper/70">{r.model}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{r.unidades.toLocaleString("pt-BR")} {r.unidade}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{formatBRL(custo)}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{r.creditos.toLocaleString("pt-BR")}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{custo ? `${(receita / custo).toFixed(1)}x` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><h2 className="mb-4 font-semibold">Adicionar ou remover créditos</h2><AdjustCredits /></Card>
        <Card className="space-y-3">
          <h2 className="font-semibold">Serviços conectados</h2>
          <ul className="space-y-2 text-sm">
            {svc.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3">
                <span>{x.label}<span className="block text-[11px] text-paper/40">{x.para} · chave fica no {x.onde}</span></span>
                <Badge tone={x.ok ? "mint" : x.onde === "worker" ? "neutral" : "alert"}>{x.ok ? "configurado" : x.onde === "worker" ? "ver no worker" : "não configurado"}</Badge>
              </li>
            ))}
          </ul>
          <h3 className="pt-3 font-semibold">Margem por unidade (pior pacote)</h3>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-paper/70">
            {unitMargins().map((u) => <li key={u.item} className="flex justify-between"><span>{u.item}</span><span>{u.creditos} cr · {u.margem}x</span></li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}
