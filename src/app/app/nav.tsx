"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui";

const ITEMS = [
  { href: "/app", label: "Painel", icon: "◐" },
  { href: "/app/novo", label: "Novo vídeo", icon: "+" },
  { href: "/app/biblioteca", label: "Biblioteca", icon: "▤" },
  { href: "/app/canais", label: "Canais", icon: "◎" },
  { href: "/app/creditos", label: "Créditos", icon: "◆" },
];

export function AppNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const items = admin ? [...ITEMS, { href: "/app/admin", label: "Admin", icon: "⚙" }] : ITEMS;
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((i) => {
        const active = i.href === "/app" ? path === "/app" : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={cx("flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm", active ? "bg-coral/15 font-semibold text-paper" : "text-paper/65 hover:bg-white/5 hover:text-paper")}>
            <span className={cx("w-4 text-center", active ? "text-coral" : "text-paper/40")}>{i.icon}</span>{i.label}
          </Link>
        );
      })}
    </nav>
  );
}
