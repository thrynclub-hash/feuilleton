import { ButtonLink } from "@/components/ui";
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-5 text-center">
      <p className="font-serif text-7xl font-bold italic text-coral">404</p>
      <p className="text-lg text-paper/70">Este capítulo não existe.</p>
      <ButtonLink href="/">Voltar ao início</ButtonLink>
    </main>
  );
}
