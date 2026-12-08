"""Modo econômico: planos por frase, legendas pela fala real, movimento de câmera,
transições simples e mixagem com ducking. Tudo local e gratuito (FFmpeg, Pillow, faster-whisper opcional)."""
import re, math, json, hashlib, difflib, subprocess, unicodedata, os, threading
import numpy as np
from PIL import Image

# ---------------------------------------------------------------- texto e planos
_SENT = re.compile(r'.+?(?:[.!?…]+["”»)\]]*(?=\s|$)|$)', re.S)
_PHRASE = re.compile(r'.+?(?:[,;:—–]+(?=\s)|$)', re.S)

def norm(word):
    w = unicodedata.normalize('NFKD', word.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]', '', w)

def units(text, level):
    """level 0 = frases, 1 = trechos entre vírgulas, 2 = palavras. Mantém o parágrafo de origem."""
    out = []
    for p, para in enumerate(re.split(r'\n\s*\n', text.strip())):
        para = ' '.join(para.split())
        if not para: continue
        sents = [m.group().strip() for m in _SENT.finditer(para) if m.group().strip()]
        for s in sents:
            if level == 0: pieces = [s]
            elif level == 1: pieces = [m.group().strip() for m in _PHRASE.finditer(s) if m.group().strip()]
            else: pieces = s.split()
            for i, piece in enumerate(pieces):
                out.append({'text': piece, 'paragraph': p, 'ends_sentence': i == len(pieces) - 1})
    return out

def scene_plan(script, count):
    """Divide o roteiro em `count` planos sem cortar frases quando possível.
    Cai para trechos entre vírgulas e, por último, palavras, só se faltar texto."""
    words = script.split()
    if not words: raise ValueError('O roteiro está vazio.')
    if count < 1 or count > 40 or count > len(words): raise ValueError('Quantidade de cenas inválida para este roteiro.')
    lines = []
    for p, para in enumerate(re.split(r'\n\s*\n', script.strip())):
        for ln in para.split('\n'):
            if ln.strip(): lines.append({'text': ' '.join(ln.split()), 'paragraph': p, 'ends_sentence': True})
    if len(lines) == count and count > 1:
        # Roteiro com uma linha por plano: respeita a decisão do autor (quebra de linha = troca de plano,
        # linha em branco = novo parágrafo/passagem de tempo).
        us, level = lines, -1
    else:
        for level in (0, 1, 2):
            us = units(script, level)
            if len(us) >= count: break
    n = len(us); cum = [0]
    for u in us: cum.append(cum[-1] + len(u['text']) + 1)
    total = cum[-1]; bounds = [0]
    for k in range(1, count):
        target = total * k / count
        lo, hi = bounds[-1] + 1, n - (count - k)
        bounds.append(min(range(lo, hi + 1), key=lambda j: (abs(cum[j] - target), -int(us[j - 1]['ends_sentence']))))
    bounds.append(n); result = []
    for i in range(count):
        grp = us[bounds[i]:bounds[i + 1]]
        text = ' '.join(u['text'] for u in grp)
        result.append({'number': i + 1, 'text': text, 'weight': sum(len(w) for w in text.split()),
                       'boundary': 'linha do roteiro' if level == -1 else ('frase' if grp[-1]['ends_sentence'] else ('trecho' if level == 1 else 'palavra')),
                       'paragraph_start': i > 0 and grp[0]['paragraph'] != us[bounds[i] - 1]['paragraph'],
                       'word_count': len(text.split())})
    return result

# ---------------------------------------------------------------- tempos das palavras
_model = None; _model_lock = threading.Lock()

def whisper_available():
    try:
        import faster_whisper  # noqa
        return True
    except Exception:
        return False

def transcribe_words(audio_path, ff, model_name=None, start=None, end=None):
    """Transcreve localmente com faster-whisper e devolve palavras com início/fim reais (segundos)."""
    global _model
    from faster_whisper import WhisperModel
    name = model_name or os.environ.get('FABRICA_WHISPER_MODEL', 'small')
    with _model_lock:
        if _model is None or _model[0] != name:
            _model = (name, WhisperModel(name, device='cpu', compute_type='int8', cpu_threads=min(4, os.cpu_count() or 1)))
        model = _model[1]
        cut = (['-ss', f'{start:.3f}'] if start else []) + (['-to', f'{end:.3f}'] if end else [])
        raw = subprocess.run([ff, '-v', 'error', '-i', str(audio_path)] + cut + ['-ac', '1', '-ar', '16000', '-f', 's16le', '-'],
                             capture_output=True, check=True, timeout=600).stdout
        audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
        segs, _ = model.transcribe(audio, language='pt', word_timestamps=True, condition_on_previous_text=False, beam_size=5)
        off = start or 0.0
        return [{'word': w.word.strip(), 'start': float(w.start) + off, 'end': float(w.end) + off} for s in segs for w in (s.words or []) if w.word.strip()]

def estimate_words(script, seconds):
    """Tempo ESTIMADO por tamanho das palavras (sem ouvir o áudio)."""
    toks = script.split(); weights = [len(t) + 1 for t in toks]; total = sum(weights) or 1
    t = 0.0; out = []
    for tok, w in zip(toks, weights):
        d = seconds * w / total; out.append({'word': tok, 'start': round(t, 3), 'end': round(t + d, 3)}); t += d
    return out

def align_script(script, asr, seconds):
    """Usa o TEXTO do roteiro e os TEMPOS da fala reconhecida. Palavras não reconhecidas são interpoladas
    entre âncoras vizinhas. Retorna (palavras, proporção casada)."""
    toks = script.split()
    a = [norm(t) for t in toks]
    # Alinhamento por CARACTERES (tolera palavras mal reconhecidas, ex. voz sintética: "creditar" ~ "acreditar").
    sc, sown = [], []
    for i, t in enumerate(a):
        for ch in t: sc.append(ch); sown.append(i)
    ac, apos = [], []
    for j, w in enumerate(asr):
        t = norm(w['word'])
        for k, ch in enumerate(t): ac.append(ch); apos.append((j, k, len(t)))
    hits = {}
    sm = difflib.SequenceMatcher(None, ''.join(sc), ''.join(ac), autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            j, pos, L = apos[blk.b + k]; w = asr[j]; d = (w['end'] - w['start']) / max(1, L)
            hits.setdefault(sown[blk.a + k], []).append((w['start'] + d * pos, w['start'] + d * (pos + 1)))
    times = [None] * len(toks)
    for i, t in enumerate(a):
        h = hits.get(i, [])
        if t and len(h) >= max(1, math.ceil(len(t) * 0.5)): times[i] = (min(x[0] for x in h), max(x[1] for x in h))
    for i in range(1, len(times)):  # garante ordem crescente
        if times[i] and times[i - 1] and times[i][0] < times[i - 1][1]: times[i] = (times[i - 1][1], max(times[i][1], times[i - 1][1] + 0.02))
    matched = sum(1 for t in times if t); mask = [bool(t) for t in times]
    real = sum(1 for x in a if x) or 1
    i = 0; n = len(toks)
    while i < n:
        if times[i]: i += 1; continue
        j = i
        while j < n and not times[j]: j += 1
        lo = times[i - 1][1] if i > 0 else 0.0
        hi = times[j][0] if j < n else max(lo, seconds)
        if hi <= lo: hi = lo + 0.05 * (j - i)
        ws = [len(toks[k]) + 1 for k in range(i, j)]; tot = sum(ws); t = lo
        for k, w in zip(range(i, j), ws):
            d = (hi - lo) * w / tot; times[k] = (t, t + d); t += d
        i = j
    words = [{'word': tok, 'start': round(min(s, seconds), 3), 'end': round(min(max(e, s + 0.02), seconds), 3), 'matched': bool(mk)} for tok, (s, e), mk in zip(toks, times, mask)]
    return words, matched / real

def word_timings(script, audio_path, seconds, ff, align='auto', transcriber=None):
    """Retorna (palavras, modo, info). modo: 'alinhada' (fala real), 'alinhada_parcial' ou 'estimada'."""
    info = {'metodo': 'tamanho do texto', 'proporcao_casada': None}
    if align != 'nao' and (transcriber or whisper_available()):
        try:
            tr = transcriber or transcribe_words
            asr = tr(audio_path, ff)
            if asr:
                words, ratio = align_script(script, asr, seconds)
                if ratio < 0.98 and transcriber is None:
                    asr = refine_gaps(script, words, asr, audio_path, ff, seconds, tr)
                    words, ratio = align_script(script, asr, seconds)
                pauses = silences(ff, audio_path) if transcriber is None else []
                snap_to_speech(words, pauses)
                info = {'metodo': 'faster-whisper local (timestamps por palavra)', 'proporcao_casada': round(ratio, 3),
                        'modelo': os.environ.get('FABRICA_WHISPER_MODEL', 'small')}
                if ratio >= 0.8: return words, 'alinhada', info
                if ratio >= 0.5: return words, 'alinhada_parcial', info
                info['motivo'] = 'reconhecimento casou menos de 50% do roteiro; o áudio pode não corresponder ao texto'
        except Exception as e:
            info = {'metodo': 'tamanho do texto', 'motivo': 'falha no alinhamento: ' + str(e)[:160]}
    elif align != 'nao':
        info['motivo'] = 'faster-whisper não instalado'
    else:
        info['motivo'] = 'alinhamento desligado pelo usuário'
    return estimate_words(script, seconds), 'estimada', info

def refine_gaps(script, words, asr, audio_path, ff, seconds, tr, min_words=3):
    """Segunda passada: trechos do roteiro sem reconhecimento (≥3 palavras) são transcritos de novo
    isoladamente, o que costuma recuperar o início do áudio e vozes sintéticas difíceis."""
    runs = []; i = 0; n = len(words)
    while i < n:
        if words[i]['matched']: i += 1; continue
        j = i
        while j < n and not words[j]['matched']: j += 1
        if j - i >= min_words: runs.append((max(0.0, words[i]['start'] - 0.3), min(seconds, words[j - 1]['end'] + 0.3)))
        i = j
    extra = []
    for a, b in runs:
        if b - a < 0.5: continue
        try: extra += tr(audio_path, ff, start=a, end=b)
        except TypeError: return asr
    if not extra: return asr
    spans = [(a, b) for a, b in runs]
    keep = [w for w in asr if not any(a <= w['start'] < b for a, b in spans)]
    return sorted(keep + extra, key=lambda w: w['start'])

def silences(ff, audio_path, noise='-40dB', min_len=0.12):
    p = subprocess.run([ff, '-hide_banner', '-nostats', '-i', str(audio_path), '-af', f'silencedetect=n={noise}:d={min_len}', '-f', 'null', '-'], capture_output=True, text=True, timeout=600)
    st = [float(x) for x in re.findall(r'silence_start: (-?[\d.]+)', p.stderr)]; en = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', p.stderr)]
    return list(zip(st, en))

def snap_to_speech(words, pauses):
    """O Whisper às vezes marca o início da palavra dentro da pausa anterior. Se o início/fim cair num
    silêncio medido no áudio, move para a borda da fala."""
    for i, w in enumerate(words):
        sentence_start = i > 0 and re.search(r'[.!?…]["”»)]*$', words[i - 1]['word'])
        for a, b in pauses:
            if sentence_start and b - a >= 0.2 and words[i - 1]['start'] < a < w['end'] + 0.4 and b > w['start']:
                # início de frase: a fala só retoma depois da pausa medida
                dur = max(0.15, w['end'] - w['start']); w['start'] = round(b, 3); w['end'] = round(b + dur, 3)
                if words[i - 1]['end'] > a: words[i - 1]['end'] = round(a, 3)
                continue
            if a <= w['start'] < b and w['end'] > b: w['start'] = round(b, 3)
            if a < w['end'] <= b and w['start'] < a: w['end'] = round(a, 3)
    for i in range(1, len(words)):  # mantém a ordem depois dos ajustes
        if words[i]['start'] < words[i - 1]['start']: words[i]['start'] = words[i - 1]['end']
        if words[i]['end'] <= words[i]['start']: words[i]['end'] = round(words[i]['start'] + 0.1, 3)
    return words

def time_scenes(scenes, words, seconds):
    """Converte o plano de texto em tempos: cada corte cai na pausa entre a última palavra de um plano
    e a primeira do próximo (meio do silêncio)."""
    idx = 0
    for i, sc in enumerate(scenes):
        first = idx; idx += sc['word_count']; last = idx - 1
        sc['first_word'], sc['last_word'] = first, last
    for i, sc in enumerate(scenes):
        start = 0.0 if i == 0 else scenes[i - 1]['end']
        if i == len(scenes) - 1: end = seconds
        else:
            a = words[sc['last_word']]['end']; b = words[scenes[i + 1]['first_word']]['start']
            end = (a + b) / 2 if b >= a else a
        sc['start'] = round(start, 3); sc['end'] = round(max(end, start + 0.4), 3)
        sc['duration'] = round(sc['end'] - sc['start'], 3)
    return scenes

# ---------------------------------------------------------------- legendas
SAFE = {  # margens em fração da altura/largura; 9:16 acima da interface do Shorts/Reels/TikTok
    '16:9': {'font': 0.064, 'margin_v': 0.10, 'margin_h': 0.08, 'max_words': 4, 'max_chars': 28},
    '9:16': {'font': 0.085, 'margin_v': 0.28, 'margin_h': 0.12, 'max_words': 3, 'max_chars': 18},
    '1:1': {'font': 0.070, 'margin_v': 0.14, 'margin_h': 0.10, 'max_words': 3, 'max_chars': 22},
}

def caption_groups(words, fmt='16:9'):
    cfg = SAFE.get(fmt, SAFE['16:9']); groups = []; cur = []
    for i, w in enumerate(words):
        if cur:
            gap = w['start'] - cur[-1]['end']
            chars = len(' '.join(x['word'] for x in cur + [w]))
            if len(cur) >= cfg['max_words'] or chars > cfg['max_chars'] or gap > 0.6 or re.search(r'[.!?…,;:]["”»)]*$', cur[-1]['word']):
                groups.append(cur); cur = []
        cur.append(w)
    if cur: groups.append(cur)
    out = []
    for gi, g in enumerate(groups):
        start = g[0]['start']; end = g[-1]['end']
        if gi + 1 < len(groups):
            nxt = groups[gi + 1][0]['start']
            end = nxt if nxt - end < 0.35 else end + 0.15
        out.append({'start': round(start, 3), 'end': round(max(end, start + 0.25), 3), 'words': g, 'text': ' '.join(x['word'] for x in g)})
    return out

def _ts_srt(t):
    ms = max(0, round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'

def _ts_ass(t):
    cs = max(0, round(t * 100)); h, cs = divmod(cs, 360000); m, cs = divmod(cs, 6000); s, cs = divmod(cs, 100)
    return f'{h}:{m:02}:{s:02}.{cs:02}'

def _esc(s): return s.replace('\\', '＼').replace('{', '(').replace('}', ')').replace('\n', ' ')

def write_srt(groups, path):
    path.write_text('\n'.join(f'{i + 1}\n{_ts_srt(g["start"])} --> {_ts_srt(g["end"])}\n{g["text"]}\n' for i, g in enumerate(groups)), encoding='utf-8')

def write_ass(groups, path, w, h, fmt='16:9', highlight=False, color='&H00FFFFFF', hl='&H0000E5FF'):
    cfg = SAFE.get(fmt, SAFE['16:9']); size = round(min(w, h) * cfg['font'])
    mv = round(h * cfg['margin_v']); mh = round(w * cfg['margin_h'])
    head = ('[Script Info]\nScriptType: v4.00+\nPlayResX: %d\nPlayResY: %d\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n'
            '[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'
            'Style: Fala,DejaVu Sans,%d,%s,%s,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,%d,1,2,%d,%d,%d,1\n\n'
            '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n') % (w, h, size, color, hl, max(2, size // 12), mh, mh, mv)
    lines = []
    for g in groups:
        if not highlight:
            lines.append(f'Dialogue: 0,{_ts_ass(g["start"])},{_ts_ass(g["end"])},Fala,,0,0,0,,{_esc(g["text"])}')
            continue
        ws = g['words']
        for k, wd in enumerate(ws):
            s = g['start'] if k == 0 else wd['start']; e = ws[k + 1]['start'] if k + 1 < len(ws) else g['end']
            if e <= s: continue
            txt = ' '.join((('{\\1c%s}%s{\\1c%s}' % (hl, _esc(x['word']), color)) if j == k else _esc(x['word'])) for j, x in enumerate(ws))
            lines.append(f'Dialogue: 0,{_ts_ass(s)},{_ts_ass(e)},Fala,,0,0,0,,{txt}')
    path.write_text(head + '\n'.join(lines) + '\n', encoding='utf-8')
    return {'font_size': size, 'margin_v': mv, 'margin_h': mh}

# ---------------------------------------------------------------- movimento e transições
MOTIONS = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'pan_up', 'pan_down', 'zoom_in_left', 'zoom_in_right']
INTENSITY = {'leve': 0.06, 'media': 0.12, 'forte': 0.20}
TRANSITIONS = ('corte', 'dissolve')

def pick_motion(seed, index, previous=None, mode='auto'):
    if mode in MOTIONS: return mode
    h = int(hashlib.sha256(f'{seed}:{index}'.encode()).hexdigest(), 16)
    kind = MOTIONS[h % len(MOTIONS)]
    if kind == previous: kind = MOTIONS[(h + 1) % len(MOTIONS)]
    return kind

def ease(p): p = min(1.0, max(0.0, p)); return p * p * (3 - 2 * p)

def crop_box(kind, p, sw, sh, z):
    """Janela (x0,y0,x1,y1) na imagem-fonte (sw×sh, já com margem de zoom z) no progresso p∈[0,1]."""
    p = ease(p); fmin = 1 / (1 + z)
    if kind in ('zoom_in', 'zoom_in_left', 'zoom_in_right'): f = 1 - (1 - fmin) * p
    elif kind == 'zoom_out': f = fmin + (1 - fmin) * p
    else: f = fmin
    cx = cy = 0.5
    half = f / 2
    if kind == 'pan_left': cx = (1 - half) - (1 - 2 * half) * p
    elif kind == 'pan_right': cx = half + (1 - 2 * half) * p
    elif kind == 'pan_up': cy = (1 - half) - (1 - 2 * half) * p
    elif kind == 'pan_down': cy = half + (1 - 2 * half) * p
    elif kind == 'zoom_in_left': cx = 0.5 - (0.5 - max(half, 0.38)) * p
    elif kind == 'zoom_in_right': cx = 0.5 + (min(1 - half, 0.62) - 0.5) * p
    cx = min(max(cx, half), 1 - half); cy = min(max(cy, half), 1 - half)
    return (cx * sw - f * sw / 2, cy * sh - f * sh / 2, cx * sw + f * sw / 2, cy * sh + f * sh / 2)

def prepare_source(path, w, h, z):
    im = Image.open(path).convert('RGB'); sw, sh = round(w * (1 + z)), round(h * (1 + z))
    sc = max(sw / im.width, sh / im.height)
    im = im.resize((math.ceil(im.width * sc), math.ceil(im.height * sc)), Image.Resampling.LANCZOS)
    x = (im.width - sw) // 2; y = (im.height - sh) // 2
    return im.crop((x, y, x + sw, y + sh))

def build_timeline(scenes, dissolve=0.5):
    """Para cada plano define o intervalo visível, considerando dissolves (sobreposição centrada no corte)."""
    for i, sc in enumerate(scenes):
        d_in = 0.0
        if i > 0 and sc.get('transition') == 'dissolve':
            d_in = min(dissolve, sc['duration'] / 2, scenes[i - 1]['duration'] / 2)
        sc['dissolve_in'] = round(d_in, 3)
    for i, sc in enumerate(scenes):
        d_out = scenes[i + 1]['dissolve_in'] if i + 1 < len(scenes) else 0.0
        sc['vis_start'] = sc['start'] - sc['dissolve_in'] / 2; sc['vis_end'] = sc['end'] + d_out / 2
    return scenes

def frame_plan(scenes, t):
    """Retorna [(índice, progresso, alpha)] dos planos visíveis no tempo t."""
    out = []
    for i, sc in enumerate(scenes):
        if sc['vis_start'] - 1e-9 <= t < sc['vis_end'] or (i == len(scenes) - 1 and t >= sc['vis_start']):
            p = (t - sc['vis_start']) / max(1e-6, sc['vis_end'] - sc['vis_start'])
            out.append([i, min(1.0, p), 1.0])
    if len(out) == 2:
        nxt = scenes[out[1][0]]; d = nxt['dissolve_in']
        a = (t - (nxt['start'] - d / 2)) / max(1e-6, d)
        out[1][2] = min(1.0, max(0.0, a))
    return out[:2]

def render_frames(scenes, sources, w, h, fps, seconds, z, sink):
    total = max(1, math.ceil(seconds * fps)); sizes = {i: src.size for i, src in enumerate(sources)}
    for n in range(total):
        t = n / fps; vis = frame_plan(scenes, t)
        if not vis: vis = [[len(scenes) - 1, 1.0, 1.0]]
        imgs = []
        for i, p, a in vis:
            sw, sh = sizes[i]
            imgs.append((sources[i].resize((w, h), Image.Resampling.BICUBIC, box=crop_box(scenes[i]['motion'], p, sw, sh, z)), a))
        frame = imgs[0][0] if len(imgs) == 1 else Image.blend(imgs[0][0], imgs[1][0], imgs[1][1])
        sink(frame.tobytes())
    return total

# ---------------------------------------------------------------- áudio
def audio_filter(seconds, has_music, music_volume=0.30, target_lufs=-14):
    fade_out = max(0.0, seconds - 0.6)
    voice = 'aresample=48000,aformat=channel_layouts=stereo'
    norm_ = f'loudnorm=I={target_lufs}:TP=-1.5:LRA=11,aresample=48000,afade=t=in:d=0.05,afade=t=out:st={fade_out:.3f}:d=0.6'
    if not has_music:
        return f'[0:a]{voice},apad=whole_dur={seconds:.3f},atrim=0:{seconds:.3f},{norm_}[a]'
    mfo = max(0.0, seconds - 2.0)
    return (f'[0:a]{voice},apad=whole_dur={seconds:.3f},atrim=0:{seconds:.3f},asplit=2[v][sc];'
            f'[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{seconds:.3f},volume={music_volume:.3f},'
            f'afade=t=in:d=1.5,afade=t=out:st={mfo:.3f}:d=2[m];'
            f'[m][sc]sidechaincompress=threshold=0.02:ratio=10:attack=15:release=350:makeup=1[md];'
            f'[v][md]amix=inputs=2:duration=first:normalize=0,{norm_}[a]')

def mix_audio(ff, voice, music, out, seconds, music_volume=0.30):
    cmd = [ff, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(voice)]
    if music: cmd += ['-stream_loop', '-1', '-i', str(music)]
    cmd += ['-filter_complex', audio_filter(seconds, bool(music), music_volume), '-map', '[a]', '-t', f'{seconds:.3f}', '-c:a', 'pcm_s16le', str(out)]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if p.returncode: raise RuntimeError('Falha na mixagem de áudio.')
    return out

def loudness(ff, path):
    p = subprocess.run([ff, '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, timeout=600)
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr)
    return float(m[-1]) if m else None
