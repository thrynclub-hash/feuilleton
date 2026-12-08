import type { Metadata } from "next";
import { getBalance, listChannels } from "@/lib/data";
import { NewProjectForm } from "./form";

export const metadata: Metadata = { title: "Novo vídeo" };

export default async function Novo(props: PageProps<"/app/novo">) {
  const sp = await props.searchParams;
  const [channels, saldo] = await Promise.all([listChannels(), getBalance()]);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl font-bold italic">Novo vídeo</h1>
        <p className="text-sm text-paper/60">Escolha a fórmula, o visual e o nível. O custo aparece antes de você gerar qualquer coisa.</p>
      </div>
      <NewProjectForm channels={channels} saldo={saldo} canal={typeof sp.canal === "string" ? sp.canal : undefined} />
    </div>
  );
}
