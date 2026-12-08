import type { Metadata } from "next";
import { LegalPage } from "@/components/legal";

export const metadata: Metadata = { title: "Termos de uso" };
const EMPRESA = process.env.NEXT_PUBLIC_EMPRESA_NOME || "[RAZÃO SOCIAL]";
const CNPJ = process.env.NEXT_PUBLIC_EMPRESA_CNPJ || "[CNPJ]";
const CONTATO = process.env.NEXT_PUBLIC_CONTATO_EMAIL || "[e-mail de contato]";

export default function Termos() {
  return (
    <LegalPage titulo="Termos de uso" atualizado="07/12/2026">
      <p>Estes Termos regem o uso do Feuilleton, serviço de criação de vídeos com inteligência artificial operado por {EMPRESA}, CNPJ {CNPJ}. Ao criar uma conta você concorda com eles.</p>
      <h2>1. O serviço</h2>
      <p>O Feuilleton gera roteiros, imagens, narração, clipes de vídeo, legendas, miniaturas e vídeos finais a partir das instruções que você fornece. Usamos fornecedores de IA contratados por nós; você não precisa (nem deve) fornecer chaves de API.</p>
      <h2>2. Conta</h2>
      <ul><li>Você precisa ter 18 anos ou mais, ou autorização do responsável legal.</li><li>Você é responsável pela segurança da sua senha e por tudo o que acontece na sua conta.</li></ul>
      <h2>3. Créditos, pagamentos e reembolso</h2>
      <ul>
        <li>As produções consomem créditos conforme a tabela exibida no app antes de cada geração. O custo é reservado no início e o que não for usado volta ao saldo.</li>
        <li>Créditos comprados em pacotes não expiram enquanto a conta estiver ativa. Créditos de planos mensais são creditados a cada cobrança aprovada.</li>
        <li>Pagamentos são processados pelo Mercado Pago (ou Kiwify, quando indicado). Não armazenamos dados de cartão.</li>
        <li>Direito de arrependimento (art. 49 do CDC): até 7 dias após a compra, com reembolso integral se os créditos não tiverem sido usados; se parte foi usada, o reembolso é proporcional ao saldo restante daquela compra.</li>
        <li>Planos podem ser cancelados a qualquer momento; o cancelamento vale para as próximas cobranças.</li>
        <li>Estornos e chargebacks removem os créditos correspondentes do saldo.</li>
      </ul>
      <h2>4. Seu conteúdo</h2>
      <ul>
        <li>Os temas e textos que você envia e os vídeos gerados para você são seus. Você pode publicá-los e monetizá-los.</li>
        <li>Você nos concede licença limitada para processar esse conteúdo apenas para prestar o serviço.</li>
        <li>Resultados de IA podem conter erros ou semelhanças não intencionais; revise antes de publicar.</li>
      </ul>
      <h2>5. Uso proibido</h2>
      <ul>
        <li>Conteúdo ilegal, sexual envolvendo menores, discurso de ódio, assédio ou incitação à violência.</li>
        <li>Deepfakes de pessoas reais sem consentimento, desinformação ou fraude.</li>
        <li>Violar direitos autorais ou marcas de terceiros.</li>
        <li>Tentar burlar limites, revender acesso ou atacar o serviço.</li>
      </ul>
      <p>Podemos recusar pedidos, suspender ou encerrar contas que violem estas regras. Os fornecedores de IA também aplicam filtros próprios; pedidos bloqueados não consomem créditos além do que já foi usado.</p>
      <h2>6. Plataformas de publicação</h2>
      <p>YouTube, TikTok, Instagram e outras plataformas têm regras próprias (incluindo rotulagem de conteúdo sintético). Cumprir essas regras é sua responsabilidade.</p>
      <h2>7. Disponibilidade e responsabilidade</h2>
      <p>Trabalhamos para manter o serviço no ar, mas ele é fornecido “no estado em que se encontra”. Nossa responsabilidade total fica limitada ao valor pago por você nos 3 meses anteriores ao fato, exceto quando a lei dispuser de outra forma.</p>
      <h2>8. Alterações</h2>
      <p>Podemos atualizar estes Termos e a tabela de créditos. Mudanças relevantes serão avisadas no app ou por e-mail com antecedência; créditos já comprados mantêm o valor da época da compra quanto à quantidade.</p>
      <h2>9. Foro e contato</h2>
      <p>Aplica-se a lei brasileira. Fica eleito o foro do domicílio do consumidor. Contato: {CONTATO}.</p>
    </LegalPage>
  );
}
