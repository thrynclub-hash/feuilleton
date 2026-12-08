// "Player" da landing: 5 cenas com Ken Burns e legenda palavra-chave colorida, só com CSS (sem vídeo pesado).
const CAPS = [
  { t: ["Seis", "e", "quarenta."], hl: 2, c: "" },
  { t: ["Ninguém", "sabe", "do", "Pix."], hl: 3, c: "text-mint" },
  { t: ["Oito", "meses", "de", "madrugada."], hl: 3, c: "text-gold" },
  { t: ["O", "primeiro", "cliente", "pagou."], hl: 3, c: "text-mint" },
  { t: ["Liberdade", "em", "silêncio."], hl: 0, c: "text-gold" },
];

export function HeroDemo() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-tr from-coral/25 via-plum/40 to-gold/20 blur-2xl" />
      <div className="grain relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-ink-2 shadow-2xl">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="demo-scene">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/landing/lofi-${i}.webp`} alt="" />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
        {CAPS.map((c, i) => (
          <p key={i} className="demo-cap px-4 font-sans text-xl font-extrabold tracking-tight text-paper drop-shadow-[0_2px_2px_rgba(0,0,0,.9)] sm:text-3xl">
            {c.t.map((w, k) => (
              <span key={k}>
                <span className={k === c.hl ? `${c.c || "text-gold"} inline-block origin-left scale-110 pl-[0.1em] pr-[0.2em]` : ""}>{w}</span>{k < c.t.length - 1 ? " " : ""}
              </span>
            ))}
          </p>
        ))}
        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-paper/90 backdrop-blur">
          <span className="h-2 w-2 animate-pulse rounded-full bg-coral" /> Capítulo 1 · Narrado Vivo
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10"><div className="demo-progress h-full bg-coral" /></div>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[11px] font-semibold uppercase tracking-wider">
        <span className="rounded-full bg-[#5b6b8a]/30 py-1 text-[#b9c6e0]">Dor</span>
        <span className="rounded-full bg-[#6b7a7f]/30 py-1 text-[#c8d2d4]">Correria</span>
        <span className="rounded-full bg-[#c46b2a]/30 py-1 text-[#f3b77e]">Virada</span>
        <span className="rounded-full bg-gold/25 py-1 text-gold">Recompensa</span>
      </div>
    </div>
  );
}
