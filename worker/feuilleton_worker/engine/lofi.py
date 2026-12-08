"""Trilha lofi ORIGINAL gerada por código (sem amostras de terceiros, sem direitos a pagar).
Piano elétrico com acordes de 7ª, baixo, bateria sintetizada com swing, chiado de vinil e filtro passa-baixa.
Serve para o protótipo e para o canal; no SaaS o cliente pode subir a própria trilha ou usar Lyria/Stable Audio (BYOK)."""
import math, wave
import numpy as np

SR = 44100
PROGRESSOES = {
    'calma': [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]],   # Fmaj7 Em7 Dm7 Cmaj7
    'esperanca': [[48, 52, 55, 59], [45, 48, 52, 55], [53, 57, 60, 64], [55, 59, 62, 65]], # Cmaj7 Am7 Fmaj7 G7
}

def _hz(m): return 440.0 * 2 ** ((m - 69) / 12)

def _lp_fast(x, cutoff):
    try:
        from scipy.signal import lfilter
        a = math.exp(-2 * math.pi * cutoff / SR); return lfilter([1 - a], [1, -a], x).astype(np.float32)
    except Exception:
        # sem scipy: média móvel (aproximação barata)
        k = max(1, int(SR / cutoff / 2)); return np.convolve(x, np.ones(k) / k, mode='same').astype(np.float32)

def generate(seconds, path=None, bpm=78, mood='calma', seed=7, act_changes=()):
    """Gera a trilha. act_changes: tempos (s) em que a música 'respira' (cai 2 s) — como no vídeo viral nos momentos emocionais."""
    rng = np.random.default_rng(seed); n = int(seconds * SR); mix = np.zeros(n, np.float32)
    beat = 60 / bpm; bar = beat * 4; prog = PROGRESSOES.get(mood, PROGRESSOES['calma'])
    t_note = np.arange(int(bar * 2 * SR)) / SR
    # piano elétrico: cada acorde dura 1 compasso, ataque suave, leve trêmolo
    for b in range(int(seconds / bar) + 1):
        start = int(b * bar * SR); chord = prog[b % len(prog)]
        L = min(len(t_note), n - start)
        if L <= 0: break
        t = t_note[:L]; env = (1 - np.exp(-t * 18)) * np.exp(-t * 0.9)
        trem = 1 + 0.08 * np.sin(2 * np.pi * 4.2 * t)
        tone = sum(np.sin(2 * np.pi * _hz(m) * t + 0.3 * np.sin(2 * np.pi * _hz(m) * 2 * t)) * (0.9 if k else 1.0) for k, m in enumerate(chord))
        mix[start:start + L] += (0.045 * tone * env * trem).astype(np.float32)
        # baixo: tônica uma oitava abaixo, nos tempos 1 e 3
        for off in (0, 2):
            s2 = start + int(off * beat * SR); L2 = min(int(beat * 1.6 * SR), n - s2)
            if L2 <= 0: continue
            tb = np.arange(L2) / SR
            mix[s2:s2 + L2] += (0.11 * np.sin(2 * np.pi * _hz(chord[0] - 12) * tb) * np.exp(-tb * 2.2) * (1 - np.exp(-tb * 60))).astype(np.float32)
    # bateria com swing: bumbo 1 e 3(+), caixa 2 e 4, chimbal em colcheias
    swing = beat * 0.08
    def hit(t0, kind):
        s = int(t0 * SR)
        if s >= n: return
        if kind == 'k':
            L = min(int(0.35 * SR), n - s); t = np.arange(L) / SR
            f = 50 + 70 * np.exp(-t * 30); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * 0.32
        elif kind == 's':
            L = min(int(0.25 * SR), n - s); t = np.arange(L) / SR
            x = (rng.standard_normal(L) * 0.5 + np.sin(2 * np.pi * 190 * t)) * np.exp(-t * 16) * 0.09
        else:
            L = min(int(0.06 * SR), n - s); t = np.arange(L) / SR
            x = np.diff(np.concatenate([[0], rng.standard_normal(L)])) * np.exp(-t * 70) * 0.025
        mix[s:s + L] += x[:L].astype(np.float32)
    for b in range(int(seconds / bar) + 1):
        t0 = b * bar
        if b < 1: continue  # entra a batida depois do 1º compasso
        hit(t0, 'k'); hit(t0 + 2.5 * beat, 'k'); hit(t0 + beat, 's'); hit(t0 + 3 * beat, 's')
        for e in range(8): hit(t0 + e * beat / 2 + (swing if e % 2 else 0), 'h')
    mix = _lp_fast(mix, 3800)
    # vinil: chiado contínuo + estalos raros
    mix += (_lp_fast(rng.standard_normal(n).astype(np.float32), 6000) * 0.004)
    pops = rng.integers(0, n, size=max(1, int(seconds * 1.5)))
    mix[pops] += rng.uniform(0.05, 0.12, size=len(pops)).astype(np.float32)
    # respiros nos momentos emocionais
    env = np.ones(n, np.float32)
    for tc in act_changes:
        a = int(max(0, tc - 0.6) * SR); b = int(min(seconds, tc + 2.0) * SR)
        if b > a: env[a:b] = np.minimum(env[a:b], 0.25 + 0.75 * np.abs(np.linspace(-1, 1, b - a)) ** 2)
    mix *= env
    fade = min(int(2 * SR), n // 3)
    if fade: mix[:fade] *= np.linspace(0, 1, fade); mix[-fade:] *= np.linspace(1, 0, fade)
    peak = float(np.max(np.abs(mix))) or 1.0; mix = mix / peak * 0.7
    st = np.stack([mix, np.roll(mix, int(0.012 * SR)) * 0.96], axis=1)  # estéreo largo barato
    pcm = (np.clip(st, -1, 1) * 32767).astype('<i2')
    if path:
        with wave.open(str(path), 'wb') as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm.tobytes())
    return pcm
