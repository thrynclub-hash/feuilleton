import Link from "next/link";
import { ButtonLink, Logo } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-ink/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="Feuilleton, início"><Logo className="h-7 sm:h-8" /></Link>
        <nav className="hidden items-center gap-7 text-sm text-paper/75 md:flex">
          <a href="#como-funciona" className="hover:text-paper">Como funciona</a>
          <a href="#estilos" className="hover:text-paper">Estilos</a>
          <a href="#precos" className="hover:text-paper">Preços</a>
          <a href="#perguntas" className="hover:text-paper">Perguntas</a>
        </nav>
        <div className="flex items-center gap-2">
          <ButtonLink href="/entrar" variant="ghost" className="hidden sm:inline-flex">Entrar</ButtonLink>
          <ButtonLink href="/entrar?modo=cadastro" className="whitespace-nowrap px-4 sm:px-5">Começar grátis</ButtonLink>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-ink">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-4">
        <div className="space-y-3 md:col-span-2">
          <Logo className="h-8" />
          <p className="max-w-sm text-sm text-paper/60">Folhetim era a novela que saía em capítulos no jornal. O Feuilleton faz o mesmo para o seu canal: uma história nova, em capítulos, toda semana.</p>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-paper">Produto</p>
          <a href="#estilos" className="block text-paper/60 hover:text-paper">Estilos</a>
          <a href="#precos" className="block text-paper/60 hover:text-paper">Preços</a>
          <Link href="/entrar" className="block text-paper/60 hover:text-paper">Entrar</Link>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-semibold text-paper">Legal</p>
          <Link href="/termos" className="block text-paper/60 hover:text-paper">Termos de uso</Link>
          <Link href="/reembolso" className="block text-paper/60 hover:text-paper">Reembolso e cancelamento</Link>
          <Link href="/privacidade" className="block text-paper/60 hover:text-paper">Privacidade e LGPD</Link>
        </div>
      </div>
      <p className="pb-8 text-center text-xs text-paper/40">© {new Date().getFullYear()} Feuilleton. Os vídeos gerados são seus.</p>
    </footer>
  );
}
