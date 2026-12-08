import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Privacidade e LGPD" };
const EMPRESA = process.env.NEXT_PUBLIC_EMPRESA_NOME || "[RAZÃO SOCIAL]";
const CONTATO = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "[e-mail do encarregado]";

export default function Privacidade() {
  return (
    <LegalPage titulo="Política de Privacidade" atualizado="07/12/2026">
      <p>Esta política explica como {EMPRESA} (controladora) trata dados pessoais no Feuilleton, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
      <h2>Quais dados coletamos</h2>
      <ul>
        <li><b>Conta:</b> nome, e-mail e senha (guardada com hash pelo provedor de autenticação).</li>
        <li><b>Uso:</b> projetos, roteiros, imagens, áudios e vídeos gerados, histórico de créditos e de produção.</li>
        <li><b>Pagamento:</b> identificadores da transação, valor e status. Dados de cartão ficam só com o Mercado Pago/Kiwify.</li>
        <li><b>Técnicos:</b> registros de acesso (IP, data e hora) exigidos pelo Marco Civil da Internet, guardados por 6 meses.</li>
      </ul>
      <h2>Para que usamos (e base legal)</h2>
      <ul>
        <li>Prestar o serviço e gerar seus vídeos: execução de contrato.</li>
        <li>Cobrança, nota fiscal e prevenção a fraude: obrigação legal e legítimo interesse.</li>
        <li>Avisos sobre a conta e mudanças no serviço: execução de contrato.</li>
        <li>Comunicações de marketing: somente com seu consentimento, que pode ser retirado a qualquer momento.</li>
      </ul>
      <h2>Com quem compartilhamos</h2>
      <p>Apenas com operadores necessários para o serviço, sob contrato: Supabase (banco, autenticação e arquivos), Vercel (hospedagem), provedor do worker de vídeo, Google (Gemini, para roteiro e imagens), Microsoft (Azure Speech, para narração), fal.ai (clipes de vídeo), Mercado Pago e Kiwify (pagamentos). Alguns ficam fora do Brasil; a transferência internacional segue o art. 33 da LGPD (cláusulas contratuais). Não vendemos dados.</p>
      <h2>Por quanto tempo</h2>
      <ul>
        <li>Conta e projetos: enquanto a conta existir. Arquivos de vídeo podem ser apagados após 90 dias sem acesso, com aviso prévio.</li>
        <li>Registros financeiros: 5 anos (obrigação fiscal).</li>
      </ul>
      <h2>Seus direitos</h2>
      <p>Você pode pedir confirmação, acesso, correção, portabilidade, anonimização ou exclusão dos seus dados, e informações sobre compartilhamento, pelo e-mail {CONTATO}. Respondemos em até 15 dias. Você também pode reclamar à ANPD.</p>
      <h2>Segurança</h2>
      <p>Conexões criptografadas, isolamento por usuário no banco (Row Level Security), arquivos privados com links temporários e chaves de fornecedores apenas no servidor.</p>
      <h2>Cookies</h2>
      <p>Usamos apenas cookies essenciais de sessão de login. Não usamos cookies de publicidade.</p>
      <h2>Encarregado (DPO)</h2>
      <p>Contato do encarregado: {CONTATO}.</p>
    </LegalPage>
  );
}
