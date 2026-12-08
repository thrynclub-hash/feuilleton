import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBalance, getProject, listJobs, mediaUrls } from "@/lib/data";
import { demoMode } from "@/lib/env";
import { Editor } from "./editor";

export const metadata: Metadata = { title: "Projeto" };

export default async function ProjetoPage(props: PageProps<"/app/projetos/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const project = await getProject(id);
  if (!project) notFound();
  const [jobs, saldo] = await Promise.all([listJobs(id, 10), getBalance()]);
  const urls = await mediaUrls([
    project.thumb_path,
    ...project.shots.flatMap((s) => [s.image_path, s.clip_path]),
    ...project.characters.map((c) => c.imagem),
  ]);
  const demo = demoMode();
  const videoUrl = project.render_path ? (demo ? (project.render_path.startsWith("/") ? project.render_path : null) : `/api/download?projeto=${project.id}`) : null;
  return <Editor project={project} jobs={jobs} saldo={saldo} urls={urls} videoUrl={videoUrl} demo={demo} autoScript={sp.gerar === "roteiro"} />;
}
