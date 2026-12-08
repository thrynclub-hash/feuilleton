import Link from "next/link";
import { requireUser, getBalance } from "@/lib/data";
import { demoMode } from "@/lib/env";
import { Logo } from "@/components/ui";
import { AppNav } from "./nav";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const saldo = await getBalance();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-white/5 bg-ink-2/60 md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r">
        <div className="flex h-full flex-col gap-6 p-4">
          <Link href="/app" className="px-2 pt-1"><Logo className="h-8" /></Link>
          <AppNav admin={user.isAdmin} />
          <div className="mt-auto hidden space-y-3 md:block">
            <Link href="/app/creditos" className="block rounded-2xl bg-ink p-4 hover:bg-ink-3">
              <p className="text-xs text-paper/50">Saldo</p>
              <p className="font-serif text-2xl font-bold italic">{saldo.toLocaleString("pt-BR")}</p>
              <p className="text-xs text-coral">créditos · comprar mais</p>
            </Link>
            <div className="flex items-center justify-between px-2 text-xs text-paper/50">
              <span className="truncate">{user.name}</span>
              <form action="/auth/sair" method="post"><button className="hover:text-paper">Sair</button></form>
            </div>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        {demoMode() && <p className="bg-gold/15 px-5 py-2 text-center text-xs font-semibold text-gold">Modo demonstração: dados fictícios, nada é salvo nem cobrado.</p>}
        <div className="mx-auto max-w-6xl px-5 py-8">{children}</div>
      </div>
    </div>
  );
}
