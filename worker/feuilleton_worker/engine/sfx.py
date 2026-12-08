"""Efeitos sonoros ORIGINAIS sintetizados por código (sem amostras de terceiros, sem direitos a pagar).

Os vídeos de referência que mais retêm têm uma camada que o Feuilleton não tinha: whoosh na troca
de plano, impacto na virada, riser antes do payoff e moeda quando aparece dinheiro. Isso é o que
separa "slideshow narrado" de "vídeo editado" — e custa zero, porque sai de matemática, não de API.

Tudo determinístico pela semente: o mesmo projeto gera exatamente os mesmos efeitos.
"""
import math

import numpy as np

SR = 48000
RNG_SEED = 3

# volume de cada efeito no mix final (o resto vem do ganho por cue)
GANHO = {
    'whoosh': 0.55,
    'pop': 0.5,
    'impact': 0.9,
    'riser': 0.6,
    'coin': 0.4,
    'sub': 0.7,
}


def _norm(x):
    peak = float(np.max(np.abs(x))) or 1.0
    return (x / peak).astype(np.float32)


def _env_hann(n, power=2.0):
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    return (np.sin(np.pi * t) ** power).astype(np.float32)


def _whoosh(rng, dur=0.36):
    """Ruído com brilho crescente: a passagem de ar de um corte."""
    n = int(dur * SR)
    x = rng.standard_normal(n).astype(np.float32)
    out = np.empty(n, np.float32)
    blocos = 12
    edges = np.linspace(0, n, blocos + 1).astype(int)
    for i in range(blocos):
        a, b = int(edges[i]), int(edges[i + 1])
        if b <= a:
            continue
        # janela grande no começo (grave) e pequena no fim (agudo)
        win = max(2, int(120 * (1.0 - i / blocos) ** 2) + 2)
        pad = win // 2
        seg = x[max(0, a - pad): min(n, b + pad)]
        sm = np.convolve(seg, np.ones(win, np.float32) / win, mode='same')
        off = max(0, a - pad)
        ini = a - off
        out[a:b] = sm[ini: ini + (b - a)]
    out -= np.convolve(out, np.ones(64, np.float32) / 64, mode='same')  # tira o miolo grave
    return _norm(out * _env_hann(n, 2.0))


def _pop(rng, dur=0.11):
    """Blip curtinho de objeto aparecendo ou palavra-chave entrando."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 1100 * np.exp(-t * 26) + 260
    ph = 2 * np.pi * np.cumsum(f) / SR
    corpo = np.sin(ph) * np.exp(-t * 38)
    clique = rng.standard_normal(n).astype(np.float32) * np.exp(-t * 240) * 0.35
    return _norm(corpo * 0.8 + clique)


def _impact(rng, dur=0.7):
    """Tapa grave na virada de ato. O som que faz o vídeo 'acontecer'."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 62 * np.exp(-t * 2.2) + 38
    ph = 2 * np.pi * np.cumsum(f) / SR
    corpo = np.sin(ph) * np.exp(-t * 6.5)
    sub = np.sin(2 * np.pi * 40 * t) * np.exp(-t * 4.0) * 0.7
    ruido = rng.standard_normal(n).astype(np.float32)
    ruido = np.convolve(ruido, np.ones(28, np.float32) / 28, mode='same') * np.exp(-t * 20) * 1.6
    x = np.tanh((corpo + sub) * 0.9 + ruido * 0.5)
    return _norm(x)


def _riser(rng, dur=0.8):
    """Subida de tensão que termina exatamente no corte."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    x = rng.standard_normal(n).astype(np.float32)
    agudo = x - np.convolve(x, np.ones(6, np.float32) / 6, mode='same')
    env = (t / dur) ** 1.8
    f = 220 * np.exp(t * 1.1)
    tom = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.25 * (t / dur) ** 2
    return _norm(agudo * env * 0.55 + tom)


def _coin(dur=0.42):
    """Dois harmônicos curtos, tipo moeda caindo — só nas palavras de dinheiro."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    a = np.sin(2 * np.pi * 1568 * t) * np.exp(-t * 13)
    b = np.sin(2 * np.pi * 2093 * t) * np.exp(-t * 11)
    atraso = int(0.055 * SR)
    b = np.concatenate([np.zeros(atraso, np.float32), b[: n - atraso]])
    return _norm(0.45 * a + 0.35 * b)


def _sub(dur=1.15):
    """Swell grave e lento, para o clima de recompensa."""
    n = int(dur * SR)
    t = np.arange(n, dtype=np.float32) / SR
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return _norm(np.sin(2 * np.pi * 46 * t) * env)


_GERADORES = {
    'whoosh': _whoosh,
    'pop': _pop,
    'impact': _impact,
    'riser': _riser,
    'coin': lambda rng: _coin(),
    'sub': lambda rng: _sub(),
}


def _make(nome, rng):
    gen = _GERADORES.get(nome)
    return gen(rng) if gen else None


def cue_sheet(shots, words, total, bpm=78.0):
    """Lista [(tempo_absoluto, efeito, ganho)] derivada do corte, não do texto.

    Regras (as mesmas das referências que funcionam):
    - abertura: riser + impacto no primeiro plano;
    - troca de ato para 'virada'/'recompensa': riser antes, impacto no corte;
    - troca comum de plano: whoosh curto;
    - palavra de dinheiro: moeda, no máximo uma a cada 3,5 s;
    - último plano: impacto, para fechar.
    """
    from . import estilos

    if not shots:
        return []
    beat = 60.0 / max(20.0, float(bpm))
    cues = []
    primeiro = shots[0].get('start', 0.0)
    cues.append((max(0.0, primeiro - 0.05), 'riser', 0.55))
    cues.append((primeiro + 0.12, 'impact', 0.75))

    ultimo = len(shots) - 1
    for i, sh in enumerate(shots):
        start = float(sh.get('start', 0.0))
        act = sh.get('act')
        prev_act = shots[i - 1].get('act') if i else None
        troca_ato = i and act != prev_act
        if i and not troca_ato and start > beat * 0.5:
            cues.append((start, 'whoosh', 0.42))
        if troca_ato:
            if act in ('virada', 'recompensa'):
                cues.append((max(0.0, start - 0.7), 'riser', 0.6))
                cues.append((start, 'impact', 0.95))
            else:
                cues.append((max(0.0, start - 0.25), 'sub', 0.65))
        if i == ultimo and i > 0:
            cues.append((max(0.0, start - 0.8), 'riser', 0.5))
            cues.append((start, 'impact', 0.85))

    visto = -99.0
    for w in words or []:
        if estilos.keyword_color(w.get('word', '')) == 'verde':
            t = float(w.get('start', 0.0))
            if t - visto > 3.5:
                cues.append((max(0.0, t - 0.04), 'coin', 0.5))
                visto = t

    vistos = {}
    limpos = []
    for t, nome, g in sorted(cues, key=lambda c: c[0]):
        if t > total:
            continue
        t = max(0.0, t)
        ant = vistos.get(nome)
        if ant is not None and abs(t - ant) < 0.32:
            continue  # dois efeitos iguais em cima um do outro viram sujeira
        vistos[nome] = t
        limpos.append((t, nome, g))
    return limpos


def build(shots, words, total, bpm=78.0, volume=0.85, seed=RNG_SEED, cues=None):
    """Track mono com todos os efeitos posicionados. Determinístico pela semente."""
    n = int(total * SR) + 1
    if n <= 1:
        return np.zeros(0, np.float32)
    rng = np.random.default_rng(seed)
    track = np.zeros(n, np.float32)
    for at, nome, ganho in (cues if cues is not None else cue_sheet(shots, words, total, bpm)):
        sig = _make(nome, rng)
        if sig is None or not len(sig):
            continue
        s = int(at * SR)
        if s >= n:
            continue
        seg = sig[: n - s]
        track[s: s + len(seg)] += seg * float(ganho) * GANHO.get(nome, 0.6)
    return (np.tanh(track * 1.2) * float(volume)).astype(np.float32)
