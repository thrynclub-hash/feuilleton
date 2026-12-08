import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForms } from "./forms";
import { entrarComGoogle } from "./actions";
import { Logo } from "@/components/ui";
import { getUser } from "@/lib/data";
import { publicEnv, supabaseConfigured } from "@/lib/env";
import { PRICING } from "@/lib/catalog";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage(props: PageProps<"/entrar">) {
  const sp = await props.searchParams;
  const proximo = typeof sp.proximo === "string" ? sp.proximo : "/app";
  if (await getUser()) redirect(proximo.startsWith("/app") ? proximo : "/app");
  const modo = sp.modo === "cadastro" ? "cadastro" : "entrar";
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <div className="relative hidden md:block">
        <Image src="/landing/lofi-4.webp" alt="" fill className="object-cover" sizes="50vw" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
        <p className="absolute bottom-10 left-10 right-10 font-serif text-4xl font-bold italic leading-tight">Toda boa história começa no capítulo um.</p>
      </div>
      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm space-y-6">
          <Link href="/"><Logo className="h-9" /></Link>
          <div>
            <h1 className="font-serif text-3xl font-bold italic">{modo === "cadastro" ? "Crie sua conta" : "Bem-vindo de volta"}</h1>
            <p className="mt-1 text-sm text-paper/60">{PRICING.bonus_cadastro} créditos de boas-vindas para a conta nova.</p>
          </div>
          {!supabaseConfigured() && <p className="rounded-xl bg-gold/10 p-3 text-sm text-gold">Supabase não configurado: defina as variáveis do .env para ativar o login.</p>}
          {sp.erro && <p className="rounded-xl bg-alert/10 p-3 text-sm text-alert">Não foi possível entrar. Tente de novo.</p>}
          <AuthForms modo={modo} proximo={proximo} />
          {publicEnv.googleAuth && (
            <form action={entrarComGoogle}>
              <input type="hidden" name="proximo" value={proximo} />
              <button className="w-full rounded-full border border-white/15 py-3 text-sm font-semibold hover:border-white/40">Continuar com Google</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
