import type { Metadata } from "next";
import { getBalance, listLedger } from "@/lib/data";
import { REASON_LABEL } from "@/lib/labels";
import { PRICING } from "@/lib/catalog";
import { estimate, formatBRL } from "@/lib/pricing";
import { Badge, Card } from "@/components/ui";
import { BuyButton } from "./buy";

export const metadata: Metadata = { title: "Créditos" };

export default async function Creditos(props: PageProps<"/app/creditos">) {
  const sp = await props.searchParams;
  const [saldo, ledger] = await Promise.all([getBalance(), listLedger(50)]);
  const ref = estimate({ tier: "vivo", style: "lofi_webcomic", durationS: 600 }).credits;
  const fmtDate = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-bold italic">Créditos</h1>
          <p className="text-sm text-paper/60">Pix ou cartão pelo Mercado Pago. Os créditos entram assim que o pagamento é aprovado.</p>
        </div>
        <Card className="py-3"><p className="text-xs text-paper/50">Saldo atual</p><p className="font-serif text-3xl font-bold italic">{saldo.toLocaleString("pt-BR")}</p></Card>
      </div>
      {sp.pagamento === "ok" && <p className="rounded-xl bg-mint/10 p-3 text-sm text-mint">Pagamento recebido. Se for Pix, os créditos aparecem em instantes.</p>}
      {sp.pagamento === "pendente" && <p className="rounded-xl bg-gold/10 p-3 text-sm text-gold">Pagamento pendente. Assim que for aprovado, os créditos entram sozinhos.</p>}
      {sp.assinatura === "ok" && <p className="rounded-xl bg-mint/10 p-3 text-sm text-mint">Assinatura criada. Os créditos do mês entram quando a primeira cobrança for aprovada.</p>}
      {sp.pagamento === "erro" && <p className="rounded-xl bg-alert/10 p-3 text-sm text-alert">O pagamento não foi concluído. Nada foi cobrado.</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pacotes avulsos</h2>
        <div className="grid gap-4 md:grid-cols-4">
          {PRICING.pacotes.map((p) => (
            <Card key={p.codigo} className={p.destaque ? "border-coral/60" : ""}>
              <div className="flex items-center justify-between"><p className="font-semibold">{p.nome}</p>{p.destaque && <Badge tone="coral">Popular</Badge>}</div>
              <p className="font-serif text-3xl font-bold italic">{formatBRL(p.preco_brl)}</p>
              <p className="text-sm text-paper/60">{p.creditos.toLocaleString("pt-BR")} créditos</p>
              <p className="text-xs text-paper/40">≈ {(p.creditos / ref).toFixed(1).replace(".", ",")} vídeos de 10 min (Narrado Vivo)</p>
              <BuyButton produto={p.codigo} label="Comprar com Pix ou cartão" destaque={p.destaque} />
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Planos mensais</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {PRICING.planos.map((p) => (
            <Card key={p.codigo} className={p.destaque ? "border-gold/60" : ""}>
              <p className="font-semibold">{p.nome}</p>
              <p className="font-serif text-3xl font-bold italic">{formatBRL(p.preco_brl)}<span className="text-sm font-normal not-italic text-paper/50">/mês</span></p>
              <p className="text-sm text-paper/60">{p.creditos.toLocaleString("pt-BR")} créditos todo mês</p>
              <BuyButton produto={p.codigo} label="Assinar no cartão" destaque={p.destaque} />
            </Card>
          ))}
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Extrato</h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-paper/50"><tr><th className="p-3">Quando</th><th className="p-3">O quê</th><th className="p-3 text-right">Créditos</th><th className="p-3 text-right">Saldo</th></tr></thead>
            <tbody>
              {ledger.map((l) => (
                <tr key={l.id} className="border-t border-white/5">
                  <td className="p-3 text-paper/60">{fmtDate(l.created_at)}</td>
                  <td className="p-3">{REASON_LABEL[l.reason] ?? l.reason}{l.note ? <span className="text-paper/45"> · {l.note}</span> : null}</td>
                  <td className={`p-3 text-right tabular-nums ${l.delta > 0 ? "text-mint" : "text-paper/80"}`}>{l.delta > 0 ? "+" : ""}{l.delta.toLocaleString("pt-BR")}</td>
                  <td className="p-3 text-right tabular-nums text-paper/60">{l.balance_after.toLocaleString("pt-BR")}</td>
                </tr>
              ))}
              {!ledger.length && <tr><td colSpan={4} className="p-6 text-center text-paper/50">Sem movimentações.</td></tr>}
            </tbody>
          </table>
        </Card>
      </section>
    </div>
  );
}
