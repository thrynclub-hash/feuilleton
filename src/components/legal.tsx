import { SiteFooter, SiteHeader } from "./site-chrome";

export function LegalPage({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="font-serif text-4xl font-bold italic">{titulo}</h1>
        <p className="mt-2 text-sm text-paper/50">Atualizado em {atualizado}</p>
        <div className="mt-10 space-y-5 leading-relaxed text-paper/80 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-paper [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}
