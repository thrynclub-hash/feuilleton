"use client";
import { useActionState } from "react";
import { criarCanal, type ActionState } from "../actions";
import { ESTILOS, PRESETS, VOZES } from "@/lib/catalog";
import { Button, Field, inputCls } from "@/components/ui";

export function ChannelForm() {
  const [s, action, pending] = useActionState<ActionState, FormData>(criarCanal, {});
  return (
    <form action={action} className="space-y-4">
      <Field label="Nome do canal"><input name="name" required className={inputCls} placeholder="Ex.: Caderno dos Signos" /></Field>
      <Field label="Nicho (opcional)"><input name="niche" className={inputCls} placeholder="Ex.: astrologia com humor" /></Field>
      <Field label="Fórmula"><select name="preset" className={inputCls}>{Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
      <Field label="Visual"><select name="style" className={inputCls}>{Object.entries(ESTILOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
      <Field label="Voz"><select name="voice" className={inputCls}>{VOZES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></Field>
      {s.erro && <p className="text-sm text-alert">{s.erro}</p>}
      {s.ok && <p className="text-sm text-mint">{s.ok}</p>}
      <Button disabled={pending} className="w-full">{pending ? "Criando…" : "Criar canal"}</Button>
    </form>
  );
}
