# Feuilleton: preços, créditos e margens

Gerado por `worker/scripts/tabela_precos.py` a partir de `config/pricing.json` (a mesma fonte que o app e o worker usam).
Preços oficiais lidos em **07/12/2026**. Câmbio usado: **US$ 1 = R$ 5,90** (cotação + IOF de cartão internacional).

**Regra:** 1 crédito custa ao Feuilleton no máximo **R$ 0,025** em fornecedores. O pacote mais barato vende o crédito a **R$ 0,0799**,
então toda unidade tem margem mínima de **3,2×** (a meta era 3×). O cliente vê o custo antes de gerar; o app reserva a estimativa
+ 10% e devolve o que não foi usado.

Para mudar preço: edite `config/pricing.json` (créditos por unidade, pacotes, planos), rode os testes (`npm test` e `npm run test:worker`)
e cole a nova saída de `python worker/scripts/tabela_precos.py` abaixo deste cabeçalho.

### Preço de cada unidade

| Item | Créditos | Custo real (US$) | Custo real (R$) | Margem no pior pacote | Fonte |
|---|---|---|---|---|---|
| Roteiro, bíblia de personagens, cenas, títulos e descrição (Gemini 3.8 Flash) (por a cada 10 min de vídeo) | 8 | 0.026 | R$ 0,15 | 4.17× | https://ai.google.dev/gemini-api/docs/pricing |
| Imagem 1K com referência do personagem (Nano Banana 2.1, Gemini API) (por imagem) | 9 | 0.037 | R$ 0,22 | 3.30× | https://ai.google.dev/gemini-api/docs/pricing |
| Narração Azure Speech pt-BR-AntonioNeural (neural padrão) (por mil caracteres) | 4 | 0.015 | R$ 0,09 | 3.61× | https://prices.azure.com/api/retail/prices (S1 Neural Text To Speech Characters: US$15 por 1M) e https://azure.microsoft.com/pricing/details/speech/ (0,5M grátis/mês no F0) |
| Montagem/render no worker (CPU, RAM, Storage e download) (por minuto de vídeo (× fator do estilo)) | 4 | 0.012 | R$ 0,07 | 4.52× | https://railway.com/pricing e https://supabase.com/pricing |
| Veo 3.1 Lite (sem áudio) (por segundo) | 8 | 0.03 | R$ 0,18 | 3.61× | https://fal.ai/models/fal-ai/veo3.1/lite/image-to-video |
| Veo 3.1 Lite (com áudio e fala) (por segundo) | 12 | 0.05 | R$ 0,30 | 3.25× | https://fal.ai/models/fal-ai/veo3.1/lite/image-to-video |
| Veo 3.1 Fast (com áudio e fala) (por segundo) | 36 | 0.15 | R$ 0,89 | 3.25× | https://fal.ai/models/fal-ai/veo3.1/fast/image-to-video |
| Seedance 2.5 Flash 720p (com áudio) (por segundo) | 72 | 0.3024 | R$ 1,78 | 3.23× | https://fal.ai/learn/devs/seedance-2-5-flash-vs-seedance-2-5 |
| Veo 3.1 (qualidade máxima, com áudio) (por segundo) | 95 | 0.4 | R$ 2,36 | 3.22× | https://fal.ai/models/fal-ai/veo3.1/image-to-video |
| Seedance 2.5 720p (qualidade máxima, com áudio) (por segundo) | 112 | 0.473 | R$ 2,79 | 3.21× | https://fal.ai/seedance-2.5 |

### Pacotes e planos

| Tipo | Nome | Créditos | Preço | R$ por crédito | Margem mínima |
|---|---|---|---|---|---|
| Pacote | Teste | 300 | R$ 29,90 | 0.0997 | 3.99× |
| Pacote | Criador | 1.200 | R$ 109,00 | 0.0908 | 3.63× |
| Pacote | Estúdio | 4.000 | R$ 339,00 | 0.0848 | 3.39× |
| Pacote | Produtora | 15.000 | R$ 1.199,00 | 0.0799 | 3.20× |
| Plano mensal | Criador mensal | 1.100 | R$ 97,00 | 0.0882 | 3.53× |
| Plano mensal | Pro mensal | 3.500 | R$ 297,00 | 0.0849 | 3.39× |
| Plano mensal | Estúdio mensal | 12.400 | R$ 997,00 | 0.0804 | 3.22× |

### Custo por vídeo: visual Lofi webcomic (viral de virada) (imagem a cada 4.5 s)

| Estilo | Motor | 1 min: créditos | 1 min: custo real | 1 min: cliente paga | 10 min: créditos | 10 min: custo real | 10 min: cliente paga | Margem |
|---|---|---|---|---|---|---|---|---|
| Narrado | — | 160 | R$ 3,80 | R$ 12,79–R$ 15,95 | 1.308 | R$ 31,35 | R$ 104,55–R$ 130,36 | 3.34× |
| Narrado Vivo | — | 164 | R$ 3,84 | R$ 13,11–R$ 16,35 | 1.332 | R$ 31,77 | R$ 106,47–R$ 132,76 | 3.35× |
| Destaques Animados | Veo 3.1 Lite (sem áudio) | 260 | R$ 5,96 | R$ 20,78–R$ 25,91 | 2.192 | R$ 50,82 | R$ 175,21–R$ 218,47 | 3.45× |
| Filme | Veo 3.1 Lite (com áudio e fala) | 844 | R$ 20,59 | R$ 67,46–R$ 84,12 | 8.186 | R$ 200,61 | R$ 654,33–R$ 815,87 | 3.26× |
| Filme | Veo 3.1 Fast (com áudio e fala) | 2.284 | R$ 55,99 | R$ 182,57–R$ 227,64 | 22.586 | R$ 554,61 | R$ 1.805,37–R$ 2.251,07 | 3.26× |
| Filme | Seedance 2.5 Flash 720p (com áudio) | 4.462 | R$ 110,38 | R$ 356,66–R$ 444,71 | 44.366 | R$ 1.098,47 | R$ 3.546,32–R$ 4.421,81 | 3.23× |
| Filme | Veo 3.1 (qualidade máxima, com áudio) | 5.824 | R$ 144,49 | R$ 465,53–R$ 580,46 | 57.986 | R$ 1.439,61 | R$ 4.635,01–R$ 5.779,27 | 3.22× |
| Filme | Seedance 2.5 720p (qualidade máxima, com áudio) | 6.862 | R$ 170,77 | R$ 548,50–R$ 683,91 | 68.366 | R$ 1.702,39 | R$ 5.464,72–R$ 6.813,81 | 3.21× |

### Custo por vídeo: visual Ilustrado quente (narrado emocional) (imagem a cada 7 s)

| Estilo | Motor | 1 min: créditos | 1 min: custo real | 1 min: cliente paga | 10 min: créditos | 10 min: custo real | 10 min: cliente paga | Margem |
|---|---|---|---|---|---|---|---|---|
| Narrado | — | 115 | R$ 2,71 | R$ 9,19–R$ 11,46 | 876 | R$ 20,87 | R$ 70,02–R$ 87,31 | 3.36× |
| Narrado Vivo | — | 119 | R$ 2,75 | R$ 9,51–R$ 11,86 | 900 | R$ 21,29 | R$ 71,94–R$ 89,70 | 3.38× |
| Destaques Animados | Veo 3.1 Lite (sem áudio) | 215 | R$ 4,86 | R$ 17,19–R$ 21,43 | 1.472 | R$ 33,97 | R$ 117,66–R$ 146,71 | 3.46× |
| Filme | Veo 3.1 Lite (com áudio e fala) | 874 | R$ 21,33 | R$ 69,86–R$ 87,11 | 7.961 | R$ 195,15 | R$ 636,35–R$ 793,45 | 3.26× |
| Filme | Veo 3.1 Fast (com áudio e fala) | 2.410 | R$ 59,09 | R$ 192,64–R$ 240,20 | 22.361 | R$ 549,15 | R$ 1.787,39–R$ 2.228,65 | 3.25× |
| Filme | Seedance 2.5 Flash 720p (com áudio) | 4.651 | R$ 115,08 | R$ 371,77–R$ 463,55 | 44.204 | R$ 1.094,61 | R$ 3.533,37–R$ 4.405,67 | 3.23× |
| Filme | Veo 3.1 (qualidade máxima, com áudio) | 6.186 | R$ 153,49 | R$ 494,47–R$ 616,54 | 57.761 | R$ 1.434,15 | R$ 4.617,03–R$ 5.756,85 | 3.22× |
| Filme | Seedance 2.5 720p (qualidade máxima, com áudio) | 7.171 | R$ 178,49 | R$ 573,20–R$ 714,71 | 68.284 | R$ 1.700,55 | R$ 5.458,17–R$ 6.805,64 | 3.21× |
