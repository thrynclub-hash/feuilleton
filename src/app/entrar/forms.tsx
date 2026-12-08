"use client";
import { useActionState, useState } from "react";
import { cadastrar, entrar, type AuthState } from "./actions";
import { Button, Field, inputCls, cx } from "@/components/ui";

export function AuthForms({ modo, proximo }: { modo: "entrar" | "cadastro"; proximo: string }) {
  const [tab, setTab] = useState(modo);
  const [sIn, aIn, pIn] = useActionState<AuthState, FormData>(entrar, {});
  const [sUp, aUp, pUp] = useActionState<AuthState, FormData>(cadastrar, {});
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 rounded-full bg-ink p-1 text-sm">
        {(["entrar", "cadastro"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cx("rounded-full py-2 font-semibold", tab === t ? "bg-coral text-paper" : "text-paper/60")}>
            {t === "entrar" ? "Entrar" : "Criar conta"}
          </button>
        ))}
      </div>
      {tab === "entrar" ? (
        <form action={aIn} className="space-y-4">
          <input type="hidden" name="proximo" value={proximo} />
          <Field label="E-mail"><input name="email" type="email" autoComplete="email" required className={inputCls} /></Field>
          <Field label="Senha"><input name="senha" type="password" autoComplete="current-password" required className={inputCls} /></Field>
          {sIn.erro && <p className="text-sm text-alert">{sIn.erro}</p>}
          <Button disabled={pIn} className="w-full py-3">{pIn ? "Entrando…" : "Entrar"}</Button>
        </form>
      ) : (
        <form action={aUp} className="space-y-4">
          <Field label="Seu nome"><input name="nome" autoComplete="name" required className={inputCls} /></Field>
          <Field label="E-mail"><input name="email" type="email" autoComplete="email" required className={inputCls} /></Field>
          <Field label="Senha" hint="Mínimo de 8 caracteres."><input name="senha" type="password" autoComplete="new-password" required minLength={8} className={inputCls} /></Field>
          <label className="flex items-start gap-2 text-xs text-paper/70">
            <input type="checkbox" name="aceite" className="mt-0.5 accent-coral" />
            <span>Li e aceito os <a href="/termos" className="underline">Termos</a> e a <a href="/privacidade" className="underline">Política de Privacidade</a>.</span>
          </label>
          {sUp.erro && <p className="text-sm text-alert">{sUp.erro}</p>}
          {sUp.ok && <p className="text-sm text-mint">{sUp.ok}</p>}
          <Button disabled={pUp} className="w-full py-3">{pUp ? "Criando…" : "Criar conta e ganhar créditos"}</Button>
        </form>
      )}
    </div>
  );
}
