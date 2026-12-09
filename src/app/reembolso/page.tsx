import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Reembolso e cancelamento" };
const EMPRESA = process.env.NEXT_PUBLIC_EMPRESA_NOME || "[RAZÃO SOCIAL]";
const CNPJ = process.env.NEXT_PUBLIC_EMPRESA_CNPJ || "[CNPJ]";
const CONTATO = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "[e-mail de contato]";

export default function Reembolso() {
  return (
    <LegalPage titulo="Reembolso e cancelamento" atualizado="09/12/2026">
      <p>
        Sem letra miúda: se você pediu o reembolso em até 7 dias e não usou os créditos, devolvemos 100% do valor. Este
        aviso é do {EMPRESA}, CNPJ {CNPJ}, e vale para todas as formas de pagamento do Feuilleton.
      </p>

      <h2>1. Direito de arrependimento (7 dias)</h2>
      <ul>
        <li>Você pode desistir da compra em até 7 dias, conforme o art. 49 do Código de Defesa do Consumidor.</li>
        <li>Se os créditos daquela compra não foram usados, o reembolso é <b>integral</b>.</li>
        <li>Se parte foi usada, o reembolso é <b>proporcional</b> ao saldo que restou daquela compra.</li>
        <li>Reembolso pedido depois de 7 dias é analisado caso a caso.</li>
      </ul>

      <h2>2. Como pedir</h2>
      <ul>
        <li>Envie um e-mail para <b>{CONTATO}</b> com o assunto “Reembolso”.</li>
        <li>Informe o e-mail da conta e, se tiver, o número do pagamento do Mercado Pago.</li>
        <li>Confirmamos a solicitação por e-mail — é a partir daí que o prazo começa a contar.</li>
      </ul>

      <h2>3. Prazo</h2>
      <ul>
        <li>Pedimos o estorno ao Mercado Pago em até 1 dia útil após confirmarmos.</li>
        <li>O valor volta para a mesma forma de pagamento. No cartão e no Pix, o prazo é o do seu banco ou operadora, em geral de 3 a 5 dias úteis.</li>
        <li>Créditos removidos aparecem no extrato do app com o motivo “reembolso”.</li>
      </ul>

      <h2>4. Assinatura mensal</h2>
      <ul>
        <li>O plano é mensal e <b>não há fidelidade</b>: você cancela quando quiser.</li>
        <li>O cancelamento vale para as próximas cobranças — a assinatura continua ativa até o fim do período já pago, sem cobrança extra.</li>
        <li>Para cancelar, mande um e-mail para <b>{CONTATO}</b> com o assunto “Cancelar plano”. Confirmamos por e-mail.</li>
        <li>Créditos do mês em curso permanecem no saldo enquanto a conta estiver ativa.</li>
      </ul>

      <h2>5. O que não cabe em reembolso</h2>
      <ul>
        <li>Créditos já consumidos em produções aprovadas (imagens, clipes e vídeos entregues).</li>
        <li>Conta suspensa por violação dos Termos de uso.</li>
      </ul>

      <h2>6. Estorno e chargeback</h2>
      <p>
        Se um pagamento for estornado pelo Mercado Pago ou contestado no cartão, os créditos correspondentes são removidos
        do saldo. O extrato do app mostra a movimentação.
      </p>

      <h2>7. Contato</h2>
      <p>Dúvidas sobre reembolso ou cancelamento: <b>{CONTATO}</b>. Respondemos em dia útil.</p>
    </LegalPage>
  );
}
