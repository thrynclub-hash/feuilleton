import type { Metadata } from "next";
import Link from "next/link";
import { getBalance, listChannels, listJobs, listProjects, mediaUrls, requireUser } from "@/lib/data";
import { STATUS_LABEL } from "@/lib/labels";
import { ButtonLink, Card } from "@/components/ui";
import { ProjectCard } from "@/components/project-card";
import { estimate, formatBRL, maxCreditPriceBRL } from "@/lib/pricing";

export const metadata: Metadata = { title: "Painel" };

export default async function Dashboard() {
  const user = await requireUser();
  const [saldo, projects, jobs, channels] = await Promise.all([getBalance(), listProjects(6), listJobs(undefined, 5), listChannels()]);
  const urls = await mediaUrls(projects.map((p) => p.thumb_path));
  const ativos = jobs.filter((j) => j.status === "queued" || j.status === "running");
  const ref = estimate({ tier: "vivo", style: "lofi_webcomic", durationS: 600 }).credits;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-paper/50">Olá, {user.name.split(" ")[0]}</p>
          <h1 className="font-serif text-4xl font-bold italic">Qual é a história de hoje?</h1>
        </div>
        <ButtonLink href="/app/novo" className="px-6 py-3">+ Novo vídeo</ButtonLink>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-paper/50">Saldo</p>
          <p className="font-serif text-4xl font-bold italic">{saldo.toLocaleString("pt-BR")}</p>
          <p className="mt-1 text-xs text-paper/50">≈ {Math.floor(saldo / ref)} vídeos de 10 min no Narrado Vivo</p>
          <Link href="/app/creditos" className="mt-3 inline-block text-sm font-semibold text-coral">Comprar créditos →</Link>
        </Card>
        <Card>
          <p className="text-sm text-paper/50">Projetos</p>
          <p className="font-serif text-4xl font-bold italic">{projects.length}</p>
          <p className="mt-1 text-xs text-paper/50">{projects.filter((p) => p.status === "pronto").length} prontos para publicar</p>
          <Link href="/app/biblioteca" className="mt-3 inline-block text-sm font-semibold text-coral">Abrir biblioteca →</Link>
        </Card>
        <Card>
          <p className="text-sm text-paper/50">Canais</p>
          <p className="font-serif text-4xl font-bold italic">{channels.length}</p>
          <p className="mt-1 truncate text-xs text-paper/50">{channels.map((c) => c.name).join(" · ") || "Crie um canal para guardar seu estilo"}</p>
          <Link href="/app/canais" className="mt-3 inline-block text-sm font-semibold text-coral">Gerenciar canais →</Link>
        </Card>
      </div>

      {ativos.length > 0 && (
        <Card>
          <h2 className="mb-3 font-semibold">Na fábrica agora</h2>
          <ul className="space-y-3">
            {ativos.map((j) => {
              const p = projects.find((x) => x.id === j.project_id);
              return (
                <li key={j.id}>
                  <Link href={`/app/projetos/${j.project_id}`} className="block space-y-1.5">
                    <div className="flex justify-between text-sm"><span className="font-medium">{p?.title ?? "Projeto"}</span><span className="text-paper/50">{STATUS_LABEL[j.status]} · {j.message}</span></div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-coral" style={{ width: `${j.progress}%` }} /></div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recentes</h2>
          <Link href="/app/biblioteca" className="text-sm text-paper/60 hover:text-paper">Ver todos</Link>
        </div>
        {projects.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => <ProjectCard key={p.id} p={p} thumb={p.thumb_path ? urls[p.thumb_path] : undefined} />)}
          </div>
        ) : (
          <Card className="py-12 text-center">
            <p className="font-serif text-2xl italic">Nenhum vídeo ainda.</p>
            <p className="mt-2 text-sm text-paper/60">Um vídeo de 10 min no Narrado Vivo custa {ref.toLocaleString("pt-BR")} créditos (até {formatBRL(ref * maxCreditPriceBRL())}).</p>
            <ButtonLink href="/app/novo" className="mt-5">Criar o primeiro</ButtonLink>
          </Card>
        )}
      </section>
    </div>
  );
}
