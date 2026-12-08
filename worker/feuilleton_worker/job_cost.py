"""Mesma regra de teto por job do app (src/lib/job-cost.ts), para testes e para a amostra local."""
import math
from . import catalog
from .pricing import estimate, engine_for, clip_duration

def job_max_credits(kind, p, shot_seconds=None):
    pr = catalog.pricing(); u = pr['unidades']
    chars = max(1, len(p.get('characters') or []))
    if kind == 'script': return math.ceil(p['duration_s'] / 600) * u['roteiro']['creditos']
    if kind == 'produce':
        e = estimate(p['tier'], p['duration_s'], p['style'], p.get('engine'), chars)
        return math.ceil((e['credits'] - math.ceil(p['duration_s'] / 600) * u['roteiro']['creditos']) * pr['reserva_extra'])
    if kind == 'regen_image': return u['imagem']['creditos']
    if kind == 'regen_clip':
        eng = engine_for(p['tier'], p.get('engine'))
        return clip_duration(eng, shot_seconds or 4) * pr['motores_video'][eng]['creditos_s'] if eng else 0
    if kind == 'render':
        return (math.ceil(p['duration_s'] / 60 * pr['tiers'][p['tier']]['render_fator']) * u['render_minuto']['creditos']
                + math.ceil(p['duration_s'] * pr['chars_por_segundo_narracao'] / 1000) * u['tts_mil_caracteres']['creditos'])
    raise ValueError(kind)
