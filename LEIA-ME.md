# Feuilleton: fábrica de vídeos de histórias com IA

Site + painel (Next.js na Vercel), banco/login/arquivos (Supabase), worker de render (Python + FFmpeg num container)
e pagamentos (Mercado Pago com Pix e cartão; Kiwify opcional). O cliente **nunca** põe chave de API: a fábrica gera
roteiro, imagens, voz e vídeo com as SUAS chaves e cobra em créditos.

```
Cliente ──► Vercel (site + /app + APIs) ──► Supabase (login, banco, fila de jobs, arquivos)
                     ▲                                  ▲
Mercado Pago ──webhook┘                    Worker (Railway) ─► Gemini (roteiro e imagens)
                                                            ─► Azure Speech (voz Antonio)
                                                            ─► fal.ai (Veo 3.1 / Seedance 2.5)
```

---

## 0. O que tem nesta pasta

| Pasta/arquivo | O que é |
|---|---|
| `src/` | Site (landing, termos, privacidade), login e o painel `/app` (novo vídeo, editor, biblioteca, créditos, admin) e as APIs |
| `config/` | **Fonte única** de preços (`pricing.json`), visuais (`styles.json`, os prompts que reproduzem os vídeos de referência) e fórmulas de roteiro (`presets.json`) |
| `supabase/SUPABASE-SETUP.sql` | Todo o banco num arquivo só (também em `supabase/migrations/`) |
| `worker/` | Worker de render: Dockerfile, código, testes e a amostra local |
| `brand/` | Logo, favicon, banners (YouTube, X, Instagram, OG) e o gerador da marca |
| `docs/PRECOS.md` | Tabela completa de créditos, custos reais e margens, com as fontes oficiais |
| `.env.example` e `worker/.env.example` | Todas as variáveis, explicadas |

---

## 1. O que PAGAR e o que CONECTAR

### 1.1 Lista de serviços

| Serviço | Para quê | Plano | Grátis? | Custo fixo/mês |
|---|---|---|---|---|
| **GitHub** | Guardar o código e ligar na Vercel | Free | Sim | R$ 0 |
| **Vercel** | Hospedar o site e as APIs | **Pro** (o Hobby proíbe uso comercial) | Hobby sim, mas não pode vender | US$ 20 ≈ R$ 118 |
| **Supabase** | Login, banco, fila de jobs e arquivos dos vídeos | **Pro** (o Free só tem 1 GB de arquivos, limite de 50 MB por arquivo e pausa por inatividade) | Free para testar | US$ 25 ≈ R$ 148 |
| **Railway** (worker) | Roda o render (FFmpeg) e chama as IAs | **Hobby** (US$ 5 já inclui US$ 5 de uso); **Pro** acima de ~300 vídeos/mês | Free dorme e não serve para fila | US$ 5 ≈ R$ 30 |
| **Google Gemini API** | Roteiro (Gemini 3.8 Flash) e imagens (Nano Banana 2.1) | Pago por uso (ative o faturamento no AI Studio) | Cota grátis pequena | R$ 0 fixo |
| **Azure Speech** | Narração oficial com a voz **pt-BR-AntonioNeural** | **S0** (pago por uso) | F0: 0,5 milhão de caracteres/mês (~55 vídeos de 10 min) | R$ 0 fixo |
| **fal.ai** | Clipes de vídeo: Veo 3.1 Lite/Fast/padrão e Seedance 2.5 (Destaques e Filme) | Créditos pré-pagos | Não | R$ 0 fixo (recarga quando precisar) |
| **Mercado Pago** | Receber em Pix e cartão; assinaturas | Conta vendedor (CNPJ ou CPF) | Sem mensalidade | Pix 0,99% · cartão na hora 4,98% por venda |
| **Resend** (SMTP) | E-mails de confirmação/recuperação de senha (o e-mail embutido do Supabase só manda poucos por hora) | Free (3 mil e-mails/mês) | Sim | R$ 0 (Pro US$ 20 acima disso) |
| **Domínio** | `feuilleton.com.br` (registro.br) ou `.com` | Anual | Não | ≈ R$ 40/ano |
| Kiwify (opcional) | Vender pacotes também pela Kiwify | Conta Kiwify | Sem mensalidade | Taxa da Kiwify por venda |

**Custo fixo mínimo para abrir:** Vercel Pro + Supabase Pro + Railway Hobby + domínio ≈ **R$ 300/mês**.

### 1.2 Custo mensal estimado por volume

Exemplo de vídeo típico: **10 minutos, Narrado Vivo, visual Lofi** = 1.332 créditos. Custo real nos fornecedores **R$ 31,77**;
o cliente paga **no mínimo R$ 106,47** (pacote mais barato por crédito).

| | 10 vídeos/mês | 100 vídeos/mês | 1.000 vídeos/mês |
|---|---|---|---|
| Gemini (roteiro + 136 imagens por vídeo) | R$ 298 | R$ 2.984 | R$ 29.842 |
| Azure Speech (9 mil caracteres por vídeo) | R$ 8 | R$ 80 | R$ 797 |
| Railway (render) | R$ 30 (dentro do Hobby) | R$ 113 | R$ 1.133 (Pro) |
| Supabase Pro (+ armazenamento extra) | R$ 148 | R$ 148 | ≈ R$ 180 |
| Vercel Pro | R$ 118 | R$ 118 | R$ 118 |
| Resend | R$ 0 | R$ 0 | R$ 118 |
| Domínio | R$ 3 | R$ 3 | R$ 3 |
| Taxas Mercado Pago (pior caso, tudo no cartão) | R$ 53 | R$ 530 | R$ 5.302 |
| **Total de custos** | **≈ R$ 660** | **≈ R$ 3.980** | **≈ R$ 37.490** |
| **Receita mínima desses vídeos** | **R$ 1.065** | **R$ 10.647** | **R$ 106.470** |

- No **Filme** entra o fal.ai: 10 min com Veo 3.1 Fast custa R$ 554,61 e o cliente paga a partir de R$ 1.805,37. Tudo sai do crédito do cliente.
- Preços dos fornecedores em dólar; câmbio usado US$ 1 = R$ 5,90 (com IOF). Detalhes e fontes oficiais em `docs/PRECOS.md`.
- Coloque **limite de gasto** em todos: Vercel (Spend Management), Supabase (Spend cap), Google Cloud (orçamento com alerta), Azure (Budget), fal.ai (só recarga manual).

### 1.3 Tabela de créditos

| Item | Créditos | Custo real |
|---|---|---|
| Roteiro completo (por 10 min) | 8 | US$ 0,026 |
| Imagem (cena, personagem ou miniatura) | 9 | US$ 0,037 |
| Narração (por mil caracteres) | 4 | US$ 0,015 |
| Render (por minuto × fator do estilo) | 4 | US$ 0,012 |
| Clipe Veo 3.1 Lite sem áudio (por segundo) | 8 | US$ 0,03 |
| Clipe Veo 3.1 Lite com fala (por segundo) | 12 | US$ 0,05 |
| Clipe Veo 3.1 Fast com fala (por segundo) | 36 | US$ 0,15 |
| Clipe Seedance 2.5 Flash (por segundo) | 72 | US$ 0,3024 |
| Clipe Veo 3.1 máximo (por segundo) | 95 | US$ 0,40 |
| Clipe Seedance 2.5 máximo (por segundo) | 112 | US$ 0,473 |

| Pacote | Créditos | Preço | | Plano mensal | Créditos | Preço |
|---|---|---|---|---|---|---|
| Teste | 300 | R$ 29,90 | | Criador | 1.100 | R$ 97 |
| Criador | 1.200 | R$ 109 | | Pro | 3.500 | R$ 297 |
| Estúdio | 4.000 | R$ 339 | | Estúdio | 12.400 | R$ 997 |
| Produtora | 15.000 | R$ 1.199 | | | | |

Bônus de cadastro: 50 créditos. Margem mínima em qualquer item: **3,2×**.

| Vídeo (visual Lofi) | 1 min | 10 min | Cliente paga (10 min) |
|---|---|---|---|
| Narrado | 160 | 1.308 | R$ 104,55 a R$ 130,36 |
| Narrado Vivo | 164 | 1.332 | R$ 106,47 a R$ 132,76 |
| Destaques Animados (Veo 3.1 Lite) | 260 | 2.192 | R$ 175,21 a R$ 218,47 |
| Filme Essencial (Veo 3.1 Lite com fala) | 844 | 8.186 | R$ 654,33 a R$ 815,87 |
| Filme Padrão (Veo 3.1 Fast) | 2.284 | 22.586 | R$ 1.805,37 a R$ 2.251,07 |
| Filme Seedance 2.5 Flash | 4.462 | 44.366 | R$ 3.546,32 a R$ 4.421,81 |
| Filme Máximo (Veo 3.1) | 5.824 | 57.986 | R$ 4.635,01 a R$ 5.779,27 |
| Filme Máximo (Seedance 2.5) | 6.862 | 68.366 | R$ 5.464,72 a R$ 6.813,81 |

Para mudar qualquer preço: edite `config/pricing.json` e rode os testes (seção 8).

---

## 2. GitHub (subir o código)

1. Crie um repositório **privado** em github.com → New repository → nome `feuilleton` (sem README).
2. Descompacte o zip numa pasta e, dentro dela:
   ```bash
   git init
   git add .
   git commit -m "Feuilleton"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/feuilleton.git
   git push -u origin main
   ```
   O `.gitignore` já impede subir `.env`, `node_modules` e `.next`.

## 3. Supabase (banco, login e arquivos)

1. supabase.com → New project. Região **South America (São Paulo)**. Guarde a senha do banco num lugar seguro.
2. **SQL Editor** → New query → cole todo o `supabase/SUPABASE-SETUP.sql` → **Run**. Deve terminar sem erro (pode rodar de novo).
3. **Project Settings → API Keys**: copie a *Project URL*, a chave **publishable** e a chave **secret** (para a Vercel e o worker).
4. **Storage → Settings**: suba o *Upload file size limit* para **500 MB** (vídeos de 10 a 30 min passam de 50 MB).
5. **Authentication → URL Configuration**:
   - Site URL: `https://SEU-DOMINIO`
   - Redirect URLs: `https://SEU-DOMINIO/auth/callback` (e `http://localhost:3000/auth/callback` para testes)
6. **Authentication → Emails → SMTP Settings**: ligue o SMTP próprio (Resend: host `smtp.resend.com`, porta 465, usuário `resend`,
   senha = API key do Resend, remetente `nao-responda@SEU-DOMINIO`). Edite os modelos de e-mail em português.
7. (Opcional) **Authentication → Providers → Google** para o botão "Continuar com Google"; depois `NEXT_PUBLIC_AUTH_GOOGLE=1`.
8. Mude para o plano **Pro** antes de abrir ao público e ative o *Spend cap*.
9. Depois de criar a sua conta no site, rode no SQL Editor o comando do fim do `SUPABASE-SETUP.sql` para virar **admin**.

## 4. Vercel (site)

1. vercel.com → Add New → Project → importe o repositório `feuilleton`. Framework: **Next.js** (detecta sozinho). Não mude os comandos.
2. **Environment Variables**: preencha conforme o `.env.example` (Supabase, Mercado Pago, `NEXT_PUBLIC_SITE_URL`, dados legais).
   As chaves de IA **não** vão na Vercel; ficam só no worker.
3. Deploy. Abra o site, crie a sua conta e teste o login.
4. Mude o time para **Pro** e configure o limite de gasto (Settings → Billing → Spend Management).

## 5. Worker de render (Railway)

1. railway.com → New Project → **Deploy from GitHub repo** → `feuilleton`. O arquivo `railway.json` na raiz já diz para usar `worker/Dockerfile`.
2. **Variables**: preencha conforme `worker/.env.example` (Supabase URL + chave secret, `GEMINI_API_KEY`, `AZURE_SPEECH_KEY`,
   `AZURE_SPEECH_REGION`, `FAL_KEY`).
3. Recursos sugeridos: 2 vCPU e 2 GB de RAM. Um worker faz um vídeo por vez; para mais vídeos simultâneos aumente as réplicas
   (cada réplica pega um job diferente da fila, sem conflito).
4. Nos logs deve aparecer `Feuilleton worker ... pronto`. Sem alguma chave, os jobs daquele tipo falham com "Serviço não configurado"
   e os créditos voltam para o cliente.
5. Alternativas: Render.com (Background Worker com Docker) ou Fly.io (`fly launch` apontando o Dockerfile) ou qualquer VPS com Docker:
   `docker build -f worker/Dockerfile -t feuilleton-worker . && docker run --env-file worker/.env feuilleton-worker`.

### Chaves de IA
- **Gemini**: aistudio.google.com → Get API key → crie no seu projeto do Google Cloud e **ative o faturamento** (sem faturamento o limite é baixo).
- **Azure Speech**: portal.azure.com → Create resource → *Speech* → região **Brazil South** → plano S0 → Keys and Endpoint.
- **fal.ai**: fal.ai → Dashboard → Keys → crie uma chave; em Billing faça a primeira recarga (ex.: US$ 20).

## 6. Pagamentos

### Mercado Pago (Pix + cartão)
1. mercadopago.com.br/developers → **Suas integrações → Criar aplicação** (Checkout Pro / Pagamentos online).
2. **Credenciais de produção** → copie o *Access Token* para `MERCADOPAGO_ACCESS_TOKEN` na Vercel.
3. **Webhooks → Configurar notificações** (modo produção):
   - URL: `https://SEU-DOMINIO/api/webhooks/mercadopago`
   - Eventos: **Pagamentos** e **Planos e assinaturas** (assinatura de pré-aprovação e pagamentos autorizados)
   - Copie a **assinatura secreta** para `MERCADOPAGO_WEBHOOK_SECRET`.
4. Para receber em Pix, cadastre uma chave Pix na conta do Mercado Pago.
5. Teste com um pacote "Teste" de R$ 29,90 pago por você mesmo e confira o crédito em /app/creditos (e o estorno, se quiser, pelo painel do MP).

Como funciona: o app cria o pedido com preço e créditos **do servidor**; o Mercado Pago avisa no webhook; o app confere a assinatura,
busca o pagamento na API do MP, confere o valor e só então credita (uma vez só, mesmo se o aviso chegar repetido). Estorno e chargeback removem os créditos.

### Kiwify (opcional)
1. Crie os produtos na Kiwify com os mesmos créditos dos pacotes.
2. Webhook: URL `https://SEU-DOMINIO/api/webhooks/kiwify`, eventos *compra aprovada, reembolso, chargeback, assinatura renovada*. Copie o token para `KIWIFY_WEBHOOK_TOKEN`.
3. Em `KIWIFY_PRODUCTS` informe qual produto da Kiwify é qual pacote: `{"ID_DO_PRODUTO":"criador"}`.
4. O crédito vai para a conta com o mesmo e-mail da compra; se a pessoa ainda não tiver conta, entra quando ela se cadastrar.

## 7. Domínio

1. Compre em registro.br (`.com.br`) ou outro registrador.
2. Vercel → Project → Settings → **Domains** → adicione `feuilleton.com.br` e `www.feuilleton.com.br`; crie no registrador os registros DNS que a Vercel mostrar.
3. Atualize `NEXT_PUBLIC_SITE_URL`, a Site URL/Redirect do Supabase e a URL do webhook do Mercado Pago para o domínio final. Faça um novo deploy.

## 8. Rodar e testar no seu computador

```bash
npm install
cp .env.example .env.local        # preencha
npm run dev                        # http://localhost:3000
npm run lint && npm run typecheck && npm test && npm run build

# ver o painel com dados fictícios, sem Supabase:
FEUILLETON_DEMO=1 npm run dev     # (deixe as variáveis do Supabase vazias)

# worker (Python 3.12 + FFmpeg)
cd worker && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
python -m unittest discover -s tests -t .
python -m scripts.amostra_local   # amostra SEM serviços pagos → amostra/feuilleton-amostra.mp4
```

## 9. Como a fábrica trabalha

1. **Novo vídeo**: o cliente escolhe fórmula (Virada de vida, Caderno dos Signos, Dia 1…, Série curta, Negócio), visual, nível e duração. O custo aparece antes.
2. **Roteiro** (job `script`): Gemini escreve em atos, com gancho, personagens (descrição visual fixa) e uma cena por imagem. O cliente edita.
3. **Produzir** (job `produce`): reserva o teto de créditos, cria a folha de cada personagem, uma imagem por cena com a folha como referência
   (mesmo rosto em tudo), clipes de IA quando o nível pede, miniatura com texto, narração Azure, legenda colorida, trilha e o MP4.
4. Cada chamada paga é cobrada na hora dentro do teto; se algo falhar, o worker tenta de novo sem gerar de novo o que já foi pago,
   e no fim devolve o que sobrou. Sem chave configurada, o job falha com aviso claro e devolve tudo.
5. **Refazer** uma imagem/um clipe ou **remontar** só o texto/legenda custa só aquilo.
6. Proteções: teto por job, 2 jobs simultâneos por conta, 30 jobs e 60 refações por hora, idempotência em tudo que mexe em saldo, RLS forçado em todas as tabelas.

## 10. Admin
- `/app/admin`: receita, custo real por fornecedor, margem, créditos vendidos/usados, status dos serviços e **adicionar/remover créditos** por e-mail.
- Os limites (jobs por hora etc.) podem ser ajustados na tabela `app_settings` do Supabase.

## 11. Checklist antes de abrir
- [ ] SQL rodado, conta admin criada, Storage com limite de 500 MB, SMTP próprio configurado
- [ ] Variáveis na Vercel e no worker; `/api/health` responde `ok`
- [ ] Um vídeo de 1 min em cada nível gerado com as suas chaves (confira voz, legenda e visual)
- [ ] Compra real de R$ 29,90 em Pix e em cartão creditou; estorno removeu
- [ ] Termos e Privacidade com razão social, CNPJ e e-mail (variáveis `NEXT_PUBLIC_EMPRESA_*`)
- [ ] Limites de gasto em Vercel, Supabase, Google, Azure e fal.ai
