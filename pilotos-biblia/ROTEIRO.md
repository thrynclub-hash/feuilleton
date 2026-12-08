# Piloto Bíblia — “O Senhor é meu pastor” (Salmo 23)

8 pilotos de **6 segundos, 9:16 vertical**, da mesma cena: 4 estilos × 2 versões (com fala/lip sync e sem fala/narração por cima).

## Roteiro (o mesmo nas 8 versões)

| Tempo | Sem lip sync | Com lip sync |
|---|---|---|
| 0,0–0,35 s | Amanhecer nas colinas de Belém; Davi de costas olhando o sol nascer | Idem, plano médio no rosto de Davi |
| 0,35–2,6 s | Narrador (voz pt-BR masculina, calma) diz: **“O Senhor é meu pastor.”** Legenda palavra a palavra | Davi olha para a câmera e **fala** a mesma frase; boca abre/fecha no ritmo de cada palavra/sílaba. Sem legenda |
| 2,6–6,0 s | Câmera aproxima devagar; Davi e a ovelha no caminho, clima de paz | Davi sorri ao terminar a frase; ovelha olha para ele |

A frase cabe em ~2 s de fala; o restante é respiro de abertura e fecho (ritmo de Short).

## Personagens

**Davi (protagonista)** — escolhido por mim para o piloto da série.
- Menino pastor de ~10 anos, cabelos castanhos cacheados, túnica bege de linho com faixa/cinto, cajado de madeira com a ponta curva.
- Prompt EN de referência: `Brazilian shepherd boy about 10 years old, curly brown hair, beige linen tunic with rope belt, wooden shepherd staff, gentle joyful expression`
- Voz: masculina pt-BR (narração adulta calma; fala do menino com pitch levemente mais agudo).

**Ovelhinha “Nuvem” (coadjuvante)** — branca e fofinha, sempre ao lado dele, olha para Davi nos momentos-chave.

**Cenário** — colinas verdes de Belém ao amanhecer, céu dourado, casinhas de Belém ao longe, caminho de terra.

## Os 4 estilos

- **Cartoon**: contorno preto grosso, cores planas saturadas, olhos grandes, expressões exageradas. O mais infantil e barato.
- **2D**: ilustração pintada/webcomic, sem contorno duro, gradientes suaves, textura de papel. Cara de livro de histórias.
- **3D**: fundo desfocado (profundidade de cinema), sombreamento no personagem e luz dourada. Cara de longa de animação.
- **Filme**: paleta dessaturada, grão de filme, vinheta e barras de cinema. Sem contorno, fotografia “real” da cena.

## Arquivos

| Arquivo | Estilo | Fala |
|---|---|---|
| `cartoon-com-lipsync.mp4` | Cartoon | Davi fala (boca sincronizada) |
| `cartoon-sem-lipsync.mp4` | Cartoon | Narrador por cima + legenda |
| `2d-com-lipsync.mp4` | 2D pintado | Davi fala |
| `2d-sem-lipsync.mp4` | 2D pintado | Narrador + legenda |
| `3d-com-lipsync.mp4` | 3D longa | Davi fala |
| `3d-sem-lipsync.mp4` | 3D longa | Narrador + legenda |
| `filme-com-lipsync.mp4` | Filme live-action (simulado) | Davi fala |
| `filme-sem-lipsync.mp4` | Filme (simulado) | Narrador + legenda |

## Prompts (para regenerar com IA de vídeo quando houver chave)

Base (usar nos dois modos):
`vertical 9:16, 6s, Davi shepherd boy about 10, curly brown hair, beige linen tunic, wooden staff, fluffy white lamb beside him, green hills of Bethlehem at sunrise, golden light`

- **Sem lip sync**: `wide shot slowly pushing in, boy seen from behind three-quarters looking at sunrise, mouth closed, does not speak; warm male narrator voice in Brazilian Portuguese over the scene says exactly: "O Senhor é meu pastor." peaceful reverent mood, no on-screen text`
- **Com lip sync**: `medium close-up, boy turns to camera smiling and speaks in Brazilian Portuguese with lips perfectly synced to every word, saying exactly: "O Senhor é meu pastor!" lamb looks at him, no subtitles, no on-screen text`

Sufixo de estilo:
- Cartoon: `expressive 2D cartoon animation, big eyes, clean outlines, soft flat colors, children's Bible storybook style`
- 2D: `painterly 2D webcomic illustration, soft cel shading, gentle gradients, warm storybook colors, subtle paper grain`
- 3D: `high-end 3D feature animation, stylized realistic CGI boy, soft cinematic lighting, shallow depth of field`
- Filme: `photorealistic live-action biblical film, real child actor, ancient linen costume, natural golden-hour light, epic cinematography`

## Nota técnica (transparência)

Nesta sessão os geradores de IA de imagem/vídeo estão **sem credencial válida** (“Missing API key” / “Invalid credential”), então estes MP4s foram **renderizados localmente**: frames desenhados por código em cada tratamento de estilo + voz pt-BR real (edge-tts) + boca animada no ritmo estimado das palavras nas versões com fala. Servem para comparar composição, ritmo e acabamento. Com chave de API configurada, os mesmos prompts acima regeneram as versões em IA (vídeo gerado) direto no painel do Feuilleton.
