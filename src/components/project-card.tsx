import Link from "next/link";
import { Badge } from "./ui";
import { ESTILOS, PRICING } from "@/lib/catalog";
import { STATUS_LABEL } from "@/lib/labels";
import type { Project } from "@/lib/types";

const TONE: Record<string, "neutral" | "coral" | "gold" | "mint" | "alert"> = { pronto: "mint", produzindo: "gold", roteiro: "gold", erro: "alert", roteiro_pronto: "coral" };

export function ProjectCard({ p, thumb }: { p: Project; thumb?: string }) {
  return (
    <Link href={`/app/projetos/${p.id}`} className="group overflow-hidden rounded-2xl border border-white/10 bg-ink-2 hover:border-white/25">
      <div className="relative aspect-video bg-ink-3">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center font-serif text-4xl italic text-paper/15">Feuilleton</div>
        )}
        <span className="absolute left-2 top-2"><Badge tone={TONE[p.status] ?? "neutral"}>{STATUS_LABEL[p.status] ?? p.status}</Badge></span>
      </div>
      <div className="space-y-1 p-4">
        <p className="line-clamp-2 font-semibold">{p.title}</p>
        <p className="text-xs text-paper/50">{PRICING.tiers[p.tier]?.label} · {ESTILOS[p.style]?.label.split(" (")[0]} · {Math.round(p.duration_s / 60) || "<1"} min · {p.aspect}</p>
      </div>
    </Link>
  );
}
