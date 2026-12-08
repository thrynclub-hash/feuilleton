import type { Metadata } from "next";
import { listProjects, mediaUrls } from "@/lib/data";
import { ProjectCard } from "@/components/project-card";
import { ButtonLink, Card } from "@/components/ui";

export const metadata: Metadata = { title: "Biblioteca" };

export default async function Biblioteca() {
  const projects = await listProjects(200);
  const urls = await mediaUrls(projects.map((p) => p.thumb_path));
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="font-serif text-4xl font-bold italic">Biblioteca</h1>
          <p className="text-sm text-paper/60">Seus projetos e vídeos. Abra um para baixar o MP4, a miniatura e a legenda.</p>
        </div>
        <ButtonLink href="/app/novo">+ Novo vídeo</ButtonLink>
      </div>
      {projects.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => <ProjectCard key={p.id} p={p} thumb={p.thumb_path ? urls[p.thumb_path] : undefined} />)}
        </div>
      ) : (
        <Card className="py-12 text-center text-paper/60">Nada por aqui ainda.</Card>
      )}
    </div>
  );
}
