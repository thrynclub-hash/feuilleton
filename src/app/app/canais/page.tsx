import type { Metadata } from "next";
import { listChannels } from "@/lib/data";
import { ESTILOS, PRESETS, VOZES } from "@/lib/catalog";
import { Card } from "@/components/ui";
import { apagarCanal } from "../actions";
import { ChannelForm } from "./form";

export const metadata: Metadata = { title: "Canais" };

export default async function Canais() {
  const channels = await listChannels();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-4xl font-bold italic">Canais</h1>
        <p className="text-sm text-paper/60">Um canal guarda a fórmula, o visual e a voz. Todo vídeo novo já sai com a cara dele.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {channels.map((c) => (
            <Card key={c.id} className="space-y-2">
              <p className="font-serif text-2xl font-bold italic">{c.name}</p>
              {c.niche && <p className="text-sm text-paper/60">{c.niche}</p>}
              <ul className="text-xs text-paper/60">
                <li>Fórmula: {PRESETS[c.preset]?.label ?? c.preset}</li>
                <li>Visual: {ESTILOS[c.style]?.label ?? c.style}</li>
                <li>Voz: {VOZES.find((v) => v.id === c.voice)?.label.split(" (")[0] ?? c.voice}</li>
              </ul>
              <div className="flex gap-3 pt-2 text-sm">
                <a href={`/app/novo?canal=${c.id}`} className="font-semibold text-coral">Novo vídeo neste canal</a>
                <form action={apagarCanal}><input type="hidden" name="id" value={c.id} /><button className="text-paper/40 hover:text-alert">Apagar</button></form>
              </div>
            </Card>
          ))}
          {!channels.length && <Card className="text-sm text-paper/60">Nenhum canal ainda. Crie o primeiro ao lado.</Card>}
        </div>
        <Card><h2 className="mb-4 font-semibold">Novo canal</h2><ChannelForm /></Card>
      </div>
    </div>
  );
}
