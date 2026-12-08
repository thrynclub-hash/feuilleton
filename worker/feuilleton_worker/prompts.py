"""Prompts da fábrica. O visual de cada estilo vem de config/styles.json (calibrado nos vídeos de referência);
o clima de cada ato (luz e cor) vem de 'climas'. Tudo em inglês para os modelos de imagem/vídeo; narração em pt-BR."""
import math
from . import catalog

WORDS_PER_SECOND = 2.35  # Antonio a -6%: ~2,35 palavras/s (medido no protótipo)

CAMERA_EN = {'zoom_in': 'slow push-in', 'zoom_out': 'slow pull-back', 'pan_left': 'slow pan to the left', 'pan_right': 'slow pan to the right',
             'pan_up': 'slow tilt up', 'pan_down': 'slow tilt down', 'zoom_in_left': 'slow push-in drifting left', 'zoom_in_right': 'slow push-in drifting right'}

SCRIPT_SCHEMA = {
    'type': 'OBJECT',
    'properties': {
        'titulo': {'type': 'STRING'},
        'gancho': {'type': 'STRING'},
        'personagens': {'type': 'ARRAY', 'items': {'type': 'OBJECT', 'properties': {
            'nome': {'type': 'STRING'}, 'papel': {'type': 'STRING'}, 'descricao_visual_en': {'type': 'STRING'}},
            'required': ['nome', 'papel', 'descricao_visual_en']}},
        'cenas': {'type': 'ARRAY', 'items': {'type': 'OBJECT', 'properties': {
            'ato': {'type': 'STRING'}, 'tipo': {'type': 'STRING', 'enum': ['narracao', 'fala']},
            'personagem': {'type': 'STRING'}, 'texto': {'type': 'STRING'}, 'visual_en': {'type': 'STRING'}},
            'required': ['ato', 'tipo', 'texto', 'visual_en']}},
        'cta_final': {'type': 'STRING'},
        'titulos': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
        'descricao': {'type': 'STRING'},
        'tags': {'type': 'ARRAY', 'items': {'type': 'STRING'}},
        'texto_thumbnail': {'type': 'STRING'},
        'thumbnail_en': {'type': 'STRING'},
    },
    'required': ['titulo', 'gancho', 'personagens', 'cenas', 'titulos', 'descricao', 'tags', 'texto_thumbnail', 'thumbnail_en'],
}

SYSTEM = ('Você é roteirista-chefe de canais de histórias narradas no YouTube brasileiro. Escreve em português do Brasil natural, '
          'frases curtas e visuais, ritmo de narração calma, sem clichês de autoajuda, sem emojis. Cada cena é UMA frase (ou duas bem curtas) '
          'que vira UMA imagem. Retenção é tudo: gancho forte, curiosidade aberta e pagamento no fim. Nunca invente marcas reais, '
          'pessoas famosas ou promessas financeiras. Conteúdo adequado para todas as idades.')

def shot_seconds(project):
    est = catalog.estilos()[project['style']]
    s = float(est['segundos_por_imagem'])
    if project['tier'] == 'filme' and project.get('engine'):
        from .pricing import clip_duration
        s = clip_duration(project['engine'], max(s, 4))
    return s

def scene_count(project):
    return max(3, math.ceil(project['duration_s'] / shot_seconds(project)))

def script_prompt(project):
    preset = catalog.presets()[project['preset']]; est = catalog.estilos()[project['style']]
    n = scene_count(project); words = max(5, round(shot_seconds(project) * WORDS_PER_SECOND))
    atos = '\n'.join(f'- ato "{a["id"]}" ({a["nome"]}): ~{round(a["proporcao"] * n)} cenas. {a["objetivo"]}' for a in preset['atos'])
    regras = '\n'.join(f'- {r}' for r in preset['regras'])
    filme = project['tier'] == 'filme'
    falas = ('Use diálogos: até metade das cenas podem ser "fala" (tipo="fala", personagem=nome), curtas (máx. 12 palavras), '
             'porque o motor de vídeo faz lip sync.') if filme else 'Use só narração (tipo="narracao"), exceto no máximo 2 falas curtas marcantes.'
    return f'''Tema do episódio: {project['topic']}
Formato: {preset['label']}. {preset['descricao']}
Duração alvo: {project['duration_s']} segundos. Escreva EXATAMENTE {n} cenas, cada uma com cerca de {words} palavras de narração (nunca mais que {words + 5}).
Estrutura em atos (use exatamente estes ids no campo "ato", na ordem):
{atos}
Regras do formato:
{regras}
{falas}
Personagens: 1 a 3 no máximo. Para cada um, "descricao_visual_en" em inglês, detalhada e FIXA (idade, rosto, cabelo, pele, roupa, um acessório marcante),
para manter o mesmo rosto em todas as imagens. Personagem padrão deste visual, se servir: {est['personagem_padrao']}.
Para cada cena, "visual_en" em inglês: o que a imagem mostra (lugar, ação, enquadramento, objetos), sem texto escrito na imagem.
"gancho" = a primeira frase (igual à primeira cena). "cta_final" = pergunta final para os comentários.
"titulos": 5 opções de título para YouTube (até 70 caracteres, curiosidade sem caça-clique enganoso).
"descricao": 2 parágrafos + 3 hashtags. "tags": 12 tags. "texto_thumbnail": 2 a 4 palavras em MAIÚSCULAS.
"thumbnail_en": cena da miniatura em inglês (rosto expressivo do protagonista, alto contraste, sem texto).'''

def _ato_clima(preset):
    return {a['id']: a['clima'] for a in preset['atos']}

def normalize_script(project, doc):
    """Ajusta o JSON do modelo: limita cenas, garante atos/climas válidos, câmera alternada e o que anima."""
    preset = catalog.presets()[project['preset']]; est = catalog.estilos()[project['style']]
    climas = _ato_clima(preset); ids = [a['id'] for a in preset['atos']]
    n_max = math.ceil(scene_count(project) * 1.08)
    chars = (doc.get('personagens') or [])[:catalog.pricing()['limites']['max_personagens']] or [
        {'nome': 'Protagonista', 'papel': 'protagonista', 'descricao_visual_en': est['personagem_padrao']}]
    names = {c['nome'] for c in chars}
    cenas = []; last_ato = ids[0]
    for i, c in enumerate((doc.get('cenas') or [])[:n_max]):
        ato = c.get('ato') if c.get('ato') in climas else last_ato; last_ato = ato
        tipo = 'fala' if c.get('tipo') == 'fala' and c.get('personagem') in names else 'narracao'
        cenas.append({'n': i + 1, 'ato': ato, 'clima': climas[ato], 'tipo': tipo, 'personagem': c.get('personagem') if tipo == 'fala' else None,
                      'texto': (c.get('texto') or '').strip()[:600], 'visual_en': (c.get('visual_en') or '').strip()[:1200],
                      'camera': est['camera'][i % len(est['camera'])], 'image_path': None, 'clip_path': None, 'animar': False})
    if not cenas: raise ValueError('O roteiro veio sem cenas.')
    mark_animated(project, cenas)
    script = {'titulo': doc.get('titulo') or project['title'], 'gancho': doc.get('gancho') or cenas[0]['texto'], 'cenas': cenas,
              'cta_final': doc.get('cta_final') or ''}
    meta = {'titulos': (doc.get('titulos') or [])[:5], 'descricao': doc.get('descricao') or '', 'tags': (doc.get('tags') or [])[:20],
            'texto_thumbnail': (doc.get('texto_thumbnail') or '')[:40], 'thumbnail_en': doc.get('thumbnail_en') or ''}
    return script, [{'nome': c['nome'][:60], 'papel': c.get('papel', '')[:80], 'descricao_visual_en': c['descricao_visual_en'][:1500], 'imagem': None} for c in chars], meta

def mark_animated(project, cenas):
    """Destaques: gancho (2 primeiras), primeira cena de cada ato e a última, até o nº de clipes da estimativa. Filme: todas."""
    tier = project['tier']
    for c in cenas: c['animar'] = tier == 'filme'
    if tier != 'destaques': return
    t = catalog.pricing()['tiers']['destaques']
    want = max(3, math.ceil(len(cenas) * t['animacao']))
    keys = [i for i in range(len(cenas)) if i < 2 or i == len(cenas) - 1 or cenas[i]['ato'] != cenas[i - 1]['ato']]
    rest = [i for i in range(len(cenas)) if i not in keys]
    step = max(1, len(rest) // max(1, want - len(keys))) if want > len(keys) else 0
    extra = rest[::step][:max(0, want - len(keys))] if step else []
    for i in sorted(set(keys + extra))[:want]: cenas[i]['animar'] = True

def _aspect_en(aspect):
    return '9:16 vertical' if aspect == '9:16' else '16:9 horizontal widescreen'

def character_sheet_prompt(project, ch):
    est = catalog.estilos()[project['style']]
    return (f"{est['prompt_estilo']}. Character reference sheet of ONE character: {ch['descricao_visual_en']}. "
            'Full body front view and a close-up portrait side by side on a plain light background, neutral expression, '
            'consistent proportions, no text, no labels, no watermark.')

def scene_prompt(project, cena, chars):
    est = catalog.estilos()[project['style']]; luz = catalog.climas()[cena['clima']]['luz']
    who = '; '.join(f"{c['nome']}: {c['descricao_visual_en']}" for c in chars) or est['personagem_padrao']
    return (f"{est['prompt_estilo']}. Characters (identical to the reference images): {who}. "
            f"Scene: {cena['visual_en']}. Narration of this moment (Portuguese, for context only): \"{cena['texto']}\". "
            f"Lighting and color mood: {luz}. Composition: {_aspect_en(project['aspect'])}, cinematic, clear focal point, "
            'leave the lower fifth of the frame calm for captions. Absolutely no text, letters, captions, logos or watermarks.')

def video_prompt(project, cena, chars, seconds, audio):
    est = catalog.estilos()[project['style']]; luz = catalog.climas()[cena['clima']]['luz']
    cam = CAMERA_EN.get(cena.get('camera') or '', 'slow cinematic camera move')
    base = (f"Animate the attached frame, keep its exact art style ({est['prompt_estilo'].split(',')[0]}) and the same characters. "
            f"Action: {cena['visual_en']}. Camera: {cam}; the scene is never static (subtle background motion, light and particles). "
            f"Mood: {luz}. {seconds} seconds.")
    if audio and cena['tipo'] == 'fala' and cena.get('personagem'):
        return base + (f" {cena['personagem']} speaks in Brazilian Portuguese with natural lip sync, saying exactly: \"{cena['texto']}\". "
                       'Ambient sound only, no music, no subtitles.')
    return base + (' No dialogue, no lip movement, ambient sound only, no music, no subtitles.' if audio else ' No subtitles.')

def thumbnail_prompt(project, meta, chars):
    est = catalog.estilos()[project['style']]
    who = '; '.join(c['descricao_visual_en'] for c in chars[:2])
    return (f"{est['prompt_estilo']}. YouTube thumbnail, {_aspect_en(project['aspect'])}. {meta.get('thumbnail_en') or 'the protagonist at the turning point of the story'}. "
            f"Characters: {who}. Very expressive face, strong contrast, warm rim light, simple background, subject on the right third, "
            'empty space on the left for a title. No text, no letters, no logos.')
