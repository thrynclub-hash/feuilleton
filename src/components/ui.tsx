import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "ghost" | "outline" | "dark";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-coral text-paper hover:bg-coral-2 shadow-[0_8px_30px_-10px_rgba(255,91,58,.7)]",
  ghost: "text-paper/80 hover:text-paper hover:bg-white/5",
  outline: "border border-paper/25 text-paper hover:border-paper/60",
  dark: "bg-ink text-paper hover:bg-ink-2",
};
const base = "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

export function Button({ variant = "primary", className, ...p }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={cx(base, VARIANTS[variant], className)} {...p} />;
}
export function ButtonLink({ variant = "primary", className, ...p }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cx(base, VARIANTS[variant], className)} {...p} />;
}
export function Card({ className, ...p }: ComponentProps<"div">) {
  return <div className={cx("rounded-2xl border border-white/10 bg-ink-2/80 p-5", className)} {...p} />;
}
export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "coral" | "gold" | "mint" | "alert"; children: ReactNode }) {
  const t = { neutral: "bg-white/10 text-paper/80", coral: "bg-coral/15 text-coral", gold: "bg-gold/15 text-gold", mint: "bg-mint/15 text-mint", alert: "bg-alert/15 text-alert" }[tone];
  return <span className={cx("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", t)}>{children}</span>;
}
export function Logo({ className = "h-8", dark = false }: { className?: string; dark?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={dark ? "/marca/logo-horizontal-escuro.svg" : "/marca/logo-horizontal-claro.svg"} alt="Feuilleton" className={cx("w-auto", className)} />;
}
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-paper/90">{label}</span>
      {children}
      {hint && <span className="block text-xs text-paper/50">{hint}</span>}
    </label>
  );
}
export const inputCls = "w-full rounded-xl border border-white/10 bg-ink px-3.5 py-2.5 text-sm text-paper placeholder:text-paper/35 focus:border-coral/70 focus:outline-none";
export { cx };
