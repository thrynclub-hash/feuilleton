"""Mesma conta de src/lib/pricing.ts (os testes dos dois lados usam tests/fixtures/estimativas.json)."""
import math
from . import catalog

def engine_for(tier, engine=None):
    t = catalog.pricing()['tiers'][tier]
    if not t['motores']: return None
    if engine and engine in t['motores']: return engine
    return t.get('motor_padrao') or t['motores'][0]

def clip_duration(engine_id, wanted):
    ds = catalog.pricing()['motores_video'][engine_id]['duracoes']
    return next((d for d in ds if d >= wanted - 1e-9), ds[-1])

def _r(n, d=4): return round(n + 0.0, d)

def estimate(tier, duration_s, style, engine=None, characters=1):
    P = catalog.pricing(); t = P['tiers'].get(tier); est = catalog.estilos().get(style)
    if not t: raise ValueError('Estilo de produção inválido.')
    if not est: raise ValueError('Visual inválido.')
    dur = max(10, min(int(round(duration_s)), t['duracao_max_s']))
    chars = max(1, min(characters or 1, P['limites']['max_personagens']))
    engine = engine_for(tier, engine)
    shot_s = est['segundos_por_imagem']
    if tier == 'filme' and engine:  # no Filme cada cena dura exatamente um clipe
        shot_s = clip_duration(engine, max(shot_s, t.get('segundos_por_plano_min', 4)))
    shots = math.ceil(dur / shot_s - 1e-12)
    images = shots + 1 + chars
    clips = clip_seconds = 0
    if engine and tier == 'destaques':
        clips = max(3, math.ceil(shots * t['animacao'] - 1e-12)); clip_seconds = clips * clip_duration(engine, t.get('clipe_s', 4))
    elif engine and tier == 'filme':
        clips = shots; clip_seconds = shots * shot_s
    u = P['unidades']; lines = []
    def add(item, qtd, unidade, cr, usd): lines.append({'item': item, 'qtd': qtd, 'unidade': unidade, 'creditos': cr, 'usd': _r(usd)})
    tts_chars = round(dur * P['chars_por_segundo_narracao'])
    su = math.ceil(dur / 600)
    add('Roteiro, personagens e títulos', su, 'pacote', su * u['roteiro']['creditos'], su * u['roteiro']['usd'])
    add('Imagens (cenas, miniatura e personagens)', images, 'imagem', images * u['imagem']['creditos'], images * u['imagem']['usd'])
    k = math.ceil(tts_chars / 1000)
    add('Narração (Azure Antonio)', k, 'mil caracteres', k * u['tts_mil_caracteres']['creditos'], tts_chars / 1000 * u['tts_mil_caracteres']['usd'])
    if engine and clip_seconds:
        m = P['motores_video'][engine]
        add(f"Clipes de IA: {m['label']}", clip_seconds, 'segundo', clip_seconds * m['creditos_s'], clip_seconds * m['usd_s'])
    ru = math.ceil(dur / 60 * t['render_fator'] - 1e-12)
    add('Montagem e render', ru, 'minuto', ru * u['render_minuto']['creditos'], dur / 60 * t['render_fator'] * u['render_minuto']['usd'])
    credits = sum(l['creditos'] for l in lines); usd = _r(sum(l['usd'] for l in lines))
    return {'tier': tier, 'engine': engine, 'duration_s': dur, 'shots': shots, 'images': images, 'clips': clips,
            'clip_seconds': clip_seconds, 'tts_chars': tts_chars, 'credits': credits,
            'reserve': math.ceil(credits * P['reserva_extra'] - 1e-12), 'usd': usd, 'brl_cost': round(usd * P['usd_brl'], 2), 'lines': lines}

def min_credit_price_brl():
    P = catalog.pricing(); return min(p['preco_brl'] / p['creditos'] for p in P['pacotes'] + P['planos'])

def credits_for_usage(kind, qty, engine=None):
    """Créditos cobrados por uso real (o worker registra cada chamada)."""
    P = catalog.pricing(); u = P['unidades']
    if kind == 'imagem': return qty * u['imagem']['creditos'], qty * u['imagem']['usd']
    if kind == 'tts': return math.ceil(qty / 1000) * u['tts_mil_caracteres']['creditos'], qty / 1000 * u['tts_mil_caracteres']['usd']
    if kind == 'roteiro': return qty * u['roteiro']['creditos'], qty * u['roteiro']['usd']
    if kind == 'render': return math.ceil(qty - 1e-12) * u['render_minuto']['creditos'], qty * u['render_minuto']['usd']
    if kind == 'video':
        m = P['motores_video'][engine]; return qty * m['creditos_s'], qty * m['usd_s']
    raise ValueError(kind)
