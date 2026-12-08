"""Montagem de todos os estilos (Narrado, Narrado Vivo, Destaques, Filme).
Plano com clipe enviado (Flow/Veo) → usa o clipe (e o áudio dele nas falas com lip sync).
Plano sem clipe → imagem (enviada ou provisória) com Ken Burns, gradação por ato e, no 'vivo', efeitos locais.
Narração por plano (cache), legenda palavra a palavra com palavras-chave coloridas, lofi com ducking, MP4."""
import json, math, re, subprocess, time
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
from . import economico, estilos, lofi, placeholder, sfx, voz

FPS = 25
AR = 48000
SIZES = {'16:9': (1280, 720), '9:16': (720, 1280), '1:1': (1080, 1080)}
GAP = 0.28           # respiro entre planos (16:9, ritmo de YouTube)
ACT_GAP = 0.75       # respiro maior na troca de ato (16:9)
# 9:16 tem outra gramática: cortes mais secos e resposta mais curta entre planos.
GAP_POR_FORMATO = {'16:9': GAP, '9:16': 0.14, '1:1': 0.2}
ACT_GAP_POR_FORMATO = {'16:9': ACT_GAP, '9:16': 0.42, '1:1': 0.55}
BPM_PADRAO = 78.0
DISSOLVE = 0.5
# truque de edição: um punch-in curto no primeiro plano da virada (o "tapa" das referências)
PUNCH_S = 0.17
PUNCH_ATO = {'virada': 0.11, 'recompensa': 0.05}

# ------------------------------------------------------------------ áudio
def decode_audio(ff, path, start=None, dur=None):
    cmd = [ff, '-v', 'error'] + (['-ss', f'{start:.3f}'] if start else []) + ['-i', str(path)] + (['-t', f'{dur:.3f}'] if dur else []) + \
          ['-vn', '-ac', '1', '-ar', str(AR), '-f', 'f32le', '-']
    p = subprocess.run(cmd, capture_output=True, timeout=600)
    if p.returncode: return np.zeros(0, np.float32)
    return np.frombuffer(p.stdout, np.float32).copy()

def probe(ff, path):
    p = subprocess.run([ff, '-hide_banner', '-i', str(path)], capture_output=True, text=True, timeout=60)
    m = re.search(r'Duration: (\d+):(\d+):(\d+\.\d+)', p.stderr)
    return {'duration': int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3]) if m else 0.0,
            'has_audio': 'Audio:' in p.stderr, 'has_video': 'Video:' in p.stderr}

def write_wav(path, mono):
    import wave
    pcm = (np.clip(mono, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(AR); f.writeframes(pcm.tobytes())

# ------------------------------------------------------------------ cor e efeitos
def grade(im, act, strength=1.0):
    r, g, b, sat, bri = estilos.ATO_GRADE.get(act, (1, 1, 1, 1, 1))
    k = lambda v: 1 + (v - 1) * strength
    im = ImageEnhance.Color(im).enhance(k(sat)); im = ImageEnhance.Brightness(im).enhance(k(bri))
    a = np.asarray(im, np.float32) * np.array([k(r), k(g), k(b)], np.float32)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def vignette(w, h, amount=0.35):
    y, x = np.ogrid[-1:1:complex(0, h), -1:1:complex(0, w)]
    v = 1 - amount * np.clip((x ** 2 + y ** 2) / 2, 0, 1) ** 1.2
    return v.astype(np.float32)[..., None]

def punch(frame, k):
    """Punch-in de 3 a 4 quadros: o plano "entra" um pouco e volta. k em 0..1."""
    if k <= 0: return frame
    w, h = frame.size; s = 1 + 0.10 * k
    nw, nh = int(round(w * s)) + 2, int(round(h * s)) + 2
    big = frame.resize((nw, nh), Image.Resampling.BILINEAR)
    l, t = (nw - w) // 2, (nh - h) // 2
    return big.crop((l, t, l + w, t + h))

def beat_grid(fmt, bpm=BPM_PADRAO):
    """Duração de plano que cai na grade musical: 1/2 tempo no vertical, 1 tempo no horizontal."""
    beat = 60.0 / max(20.0, float(bpm or BPM_PADRAO))
    return beat / 2 if fmt == '9:16' else beat

def snap_dur(dur, speech, gap, grid):
    """Arredonda o plano para a grade, mas só se não apertar a fala e a diferença for pequena."""
    if grid <= 0: return dur
    alvo = round(dur / grid) * grid
    if alvo < speech + gap * 0.6 or alvo < 1.4: return dur
    return alvo if abs(alvo - dur) <= 0.4 else dur


class Effects:
    """Efeitos procedurais do 'Narrado Vivo' (sem IA, custo zero). Determinísticos pela semente."""
    def __init__(self, w, h, names, seed=1):
        self.w, self.h, self.names = w, h, list(names); self.rng = np.random.default_rng(seed)
        self.grain = [(self.rng.standard_normal((h // 2, w // 2, 1)) * 3.5).astype(np.float32) for _ in range(4)]
        n = 160 if 'chuva' in self.names else 0
        self.drops = np.column_stack([self.rng.uniform(0, w, n), self.rng.uniform(0, h, n), self.rng.uniform(900, 1500, n), self.rng.uniform(18, 40, n)])
        m = 45 if 'poeira' in self.names else 0
        self.dust = np.column_stack([self.rng.uniform(0, w, m), self.rng.uniform(0, h, m), self.rng.uniform(1.5, 4.5, m), self.rng.uniform(0, 6.28, m)])
    def apply(self, frame, t, idx):
        if not self.names: return frame
        a = np.asarray(frame, np.float32)
        if 'tela' in self.names: a *= 1 + 0.035 * math.sin(t * 2 * math.pi * 0.7) + 0.015 * math.sin(t * 2 * math.pi * 3.1)
        if 'noite' in self.names: a *= 0.96 + 0.04 * math.sin(t * 1.3)
        img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        if len(self.drops) or len(self.dust):
            ov = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
            for x, y, v, L in self.drops:
                yy = (y + v * t) % (self.h + 60) - 30; xx = (x - 0.18 * v * t) % self.w
                d.line([xx, yy, xx - 0.18 * L, yy + L], fill=(210, 225, 255, 95), width=1)
            for x, y, r, ph in self.dust:
                xx = (x + 14 * math.sin(t * 0.4 + ph) + 8 * t) % self.w; yy = (y - 10 * t + 6 * math.sin(t * 0.7 + ph)) % self.h
                al = int(70 + 60 * math.sin(t * 1.5 + ph)); d.ellipse([xx - r, yy - r, xx + r, yy + r], fill=(255, 236, 190, max(0, al)))
            img = Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')
        if 'grao' in self.names:
            g = self.grain[(idx // 3) % len(self.grain)]  # grão troca a cada 3 quadros: mesmo efeito, arquivo bem menor
            a = np.asarray(img, np.float32); g = np.repeat(np.repeat(g, 2, 0), 2, 1)[:self.h, :self.w]
            img = Image.fromarray(np.clip(a + g, 0, 255).astype(np.uint8))
        return img

# ------------------------------------------------------------------ fontes de imagem por plano
class StillSource:
    def __init__(self, path, w, h, z, motion, act, effects, seed, grade_strength=1.0):
        im = economico.prepare_source(path, w, h, z) if isinstance(path, (str, Path)) else path
        self.src = grade(im, act, grade_strength); self.w, self.h, self.z, self.motion = w, h, z, motion
        self.fx = Effects(w, h, effects, seed) if effects else None
    def frame(self, t_local, dur, idx):
        sw, sh = self.src.size; p = min(1.0, max(0.0, t_local / max(1e-6, dur)))
        f = self.src.resize((self.w, self.h), Image.Resampling.BICUBIC, box=economico.crop_box(self.motion, p, sw, sh, self.z))
        return self.fx.apply(f, t_local, idx) if self.fx else f
    def close(self): pass

class ClipSource:
    """Lê o clipe em sequência (FFmpeg), já no tamanho do vídeo (cobre e corta). Antes do início devolve o 1º quadro;
    depois do fim, o último (congelado) — usado só nos dissolves."""
    def __init__(self, ff, path, w, h, offset=0.0):
        self.w, self.h = w, h; self.n = 0; self.last = None
        vf = f'scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={FPS},format=rgb24'
        self.p = subprocess.Popen([ff, '-v', 'error'] + (['-ss', f'{offset:.3f}'] if offset else []) + ['-i', str(path), '-an', '-vf', vf, '-f', 'rawvideo', '-'],
                                  stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    def _read(self):
        buf = self.p.stdout.read(self.w * self.h * 3)
        if len(buf) < self.w * self.h * 3: return None
        self.n += 1; return Image.frombuffer('RGB', (self.w, self.h), buf, 'raw', 'RGB', 0, 1)
    def frame(self, t_local, dur, idx):
        want = int(max(0.0, t_local) * FPS)
        if self.last is None: self.last = self._read() or Image.new('RGB', (self.w, self.h))
        while self.n <= want:
            f = self._read()
            if f is None: break
            self.last = f
        return self.last
    def close(self):
        try: self.p.stdout.close(); self.p.kill(); self.p.wait(timeout=5)
        except Exception: pass

# ------------------------------------------------------------------ legendas palavra a palavra
CORES = {'branco': '&H00FFFFFF', 'amarelo': '&H004AD5FF', 'verde': '&H0084DC3D', 'vermelho': '&H004D4DFF'}

def caption_groups(words, max_words=3, max_chars=22):
    groups, cur = [], []
    for w in words:
        if cur and (len(cur) >= max_words or len(' '.join(x['word'] for x in cur + [w])) > max_chars or w['start'] - cur[-1]['end'] > 0.5
                    or re.search(r'[.!?…,;:]["”»)]*$', cur[-1]['word'])):
            groups.append(cur); cur = []
        cur.append(w)
    if cur: groups.append(cur)
    out = []
    for i, g in enumerate(groups):
        end = g[-1]['end']
        if i + 1 < len(groups): nxt = groups[i + 1][0]['start']; end = nxt if nxt - end < 0.35 else end + 0.15
        out.append({'start': g[0]['start'], 'end': max(end, g[0]['start'] + 0.25), 'words': g, 'text': ' '.join(x['word'] for x in g)})
    return out

def write_kinetic_ass(groups, path, w, h, fmt='16:9', mode='destaque', upper=False):
    """mode 'destaque': grupo de até 3 palavras, a palavra falada em amarelo e maior; 'palavra': uma palavra por vez.
    Palavras de dinheiro sempre verdes e de problema sempre vermelhas."""
    cfg = economico.SAFE.get(fmt, economico.SAFE['16:9']); size = round(min(w, h) * cfg['font'] * 1.15)
    mv = round(h * cfg['margin_v']); mh = round(w * cfg['margin_h'])
    head = ('[Script Info]\nScriptType: v4.00+\nPlayResX: %d\nPlayResY: %d\nWrapStyle: 0\nScaledBorderAndShadow: yes\n\n'
            '[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n'
            'Style: K,DejaVu Sans,%d,&H00FFFFFF,&H00FFFFFF,&H00101010,&H78000000,-1,0,0,0,100,100,0,0,1,%d,2,2,%d,%d,%d,1\n'
            'Style: C,DejaVu Sans,%d,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,1,0,3,%d,0,2,%d,%d,%d,1\n\n'
            '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n') % (
                w, h, size, max(3, size // 9), mh, mh, mv, round(size * 0.82), max(6, size // 4), mh, mh, mv)
    lines = []; ts = economico._ts_ass; esc = economico._esc
    def colored(wd, prev, active):
        c = estilos.keyword_color(wd['word'], prev)
        col = CORES['verde'] if c == 'verde' else CORES['vermelho'] if c == 'vermelho' else (CORES['amarelo'] if active else CORES['branco'])
        txt = esc(wd['word'].upper() if upper else wd['word'])
        if active: return '{\\1c%s\\fscx112\\fscy112}%s{\\fscx100\\fscy100\\1c&H00FFFFFF}' % (col, txt)
        return ('{\\1c%s}%s{\\1c&H00FFFFFF}' % (col, txt)) if c else txt
    for g in groups:
        ws = g['words']
        if mode == 'caixa':  # frase inteira numa caixa preta (estilo ilustrado quente), cores só nas palavras-chave
            txt = ' '.join(colored(x, ws[j - 1]['word'] if j else '', False) for j, x in enumerate(ws))
            lines.append(f'Dialogue: 0,{ts(g["start"])},{ts(g["end"])},C,,0,0,0,,{{\\fad(80,40)}}{txt}')
            continue
        if mode == 'palavra':
            for k, wd in enumerate(ws):
                s = g['start'] if k == 0 else wd['start']; e = ws[k + 1]['start'] if k + 1 < len(ws) else g['end']
                if e > s: lines.append(f'Dialogue: 0,{ts(s)},{ts(e)},K,,0,0,0,,{{\\fad(40,0)}}' + colored(wd, ws[k - 1]['word'] if k else '', True))
            continue
        for k, wd in enumerate(ws):
            s = g['start'] if k == 0 else wd['start']; e = ws[k + 1]['start'] if k + 1 < len(ws) else g['end']
            if e <= s: continue
            pop = '{\\fad(60,0)}' if k == 0 else ''
            txt = ' '.join(colored(x, ws[j - 1]['word'] if j else '', j == k) for j, x in enumerate(ws))
            lines.append(f'Dialogue: 0,{ts(s)},{ts(e)},K,,0,0,0,,{pop}{txt}')
    path.write_text(head + '\n'.join(lines) + '\n', encoding='utf-8')
    return {'font_size': size, 'margin_v': mv, 'grupos': len(groups)}

# ------------------------------------------------------------------ montagem
def _shot_words(text, boundaries, offset, dur):
    if boundaries:
        words, _ = economico.align_script(text, [dict(b) for b in boundaries], dur)
    else:
        words = economico.estimate_words(text, dur)
    return [{'word': w['word'], 'start': round(w['start'] + offset, 3), 'end': round(w['end'] + offset, 3)} for w in words]

def filter_path(p):
    """Caminho para dentro de um filtro do FFmpeg: barras normais e ':' escapado (Windows: C\\:/...)."""
    return Path(p).as_posix().replace(':', r'\:')

def plan_timeline(project, folder, ff, espeak_fn=None, log=print):
    """Gera/reaproveita as falas e calcula os tempos de cada plano. Retorna (shots, voz_track, palavras, info)."""
    tier = project.get('tier', 'narrado'); shots = project['shots']; vcfg = project.get('voice') or {}
    fmt = project.get('format', '16:9')
    gap = GAP_POR_FORMATO.get(fmt, GAP); act_gap = ACT_GAP_POR_FORMATO.get(fmt, ACT_GAP)
    grid = beat_grid(fmt, (project.get('music') or {}).get('bpm', BPM_PADRAO))
    provider = vcfg.get('provider') or voz.best_free_provider()[0]; voice = vcfg.get('voice'); rate = vcfg.get('rate', '-6%')
    speaker_voices = project.get('speaker_voices') or {}
    cache = Path(folder) / 'vozes'; t = 0.4; track = []; words = []; used = set(); fallbacks = []
    for i, sh in enumerate(shots):
        if i and shots[i - 1]['act'] != sh['act']: t += act_gap - gap
        clip = (folder / sh['media']['clip']) if sh['media'].get('clip') else None
        sh['source'] = 'clipe' if clip and clip.is_file() and tier in ('destaques', 'filme') else 'imagem'
        info = probe(ff, clip) if sh['source'] == 'clipe' else None
        use_clip_audio = bool(info and info['has_audio'] and sh['kind'] == 'fala')
        audio = None; bounds = None
        if not use_clip_audio:
            v = speaker_voices.get(sh.get('speaker') or '', voice) if sh['kind'] == 'fala' else voice
            try:
                wav, bounds, prov, v = voz.synthesize(sh['text'], cache, ff, provider, v, rate, espeak_fn)
            except voz.VoiceUnavailable as e:
                if provider == 'azure': raise  # produção: nunca troca a voz do cliente por outra pior sem avisar
                fb, fv = voz.best_free_provider()
                fallbacks.append(f'plano {sh["n"]}: {e} → {fb}')
                wav, bounds, prov, v = voz.synthesize(sh['text'], cache, ff, fb, fv, rate, espeak_fn)
            used.add(f'{prov}:{v}'); audio = decode_audio(ff, wav)
        speech = len(audio) / AR if audio is not None else 0.0
        if sh['source'] == 'clipe':
            dur = min(info['duration'], max(speech + 0.3, 2.0)) if not use_clip_audio else info['duration']
            dur = max(dur, speech + 0.2)
            if use_clip_audio:
                audio = decode_audio(ff, clip, dur=dur); words += _shot_words(sh['text'], None, t + 0.15, max(0.5, dur - 0.4))
        else:
            dur = snap_dur(max(1.6, speech + gap), speech, gap, grid)

        if audio is not None and sh['source'] == 'clipe' and not use_clip_audio and info['has_audio']:
            amb = decode_audio(ff, clip, dur=dur) * 0.35; n = max(len(audio), len(amb))
            audio = np.pad(audio, (0, n - len(audio))) + np.pad(amb, (0, n - len(amb)))
        if not use_clip_audio: words += _shot_words(sh['text'], bounds, t, speech)
        sh['start'] = round(t, 3); sh['end'] = round(t + dur, 3); sh['duration'] = round(dur, 3)
        track.append((t, audio)); t += dur
    total = t + 0.8
    shots[-1]['end'] = round(total, 3); shots[-1]['duration'] = round(total - shots[-1]['start'], 3)
    mono = np.zeros(int(total * AR) + AR, np.float32)
    for st, a in track:
        if a is None or not len(a): continue
        s = int(st * AR); mono[s:s + len(a)] += a[:len(mono) - s]
    return shots, mono[:int(total * AR)], words, {'vozes': sorted(used), 'fallbacks': fallbacks, 'duracao': round(total, 3)}

def render_project(project, folder, ff, out_name='video.mp4', espeak_fn=None, log=print, preview=False):
    """Monta o vídeo do projeto. preview=True: 640×360 (rápido)."""
    t0 = time.time(); folder = Path(folder); fmt = project.get('format', '16:9'); tier = project.get('tier', 'narrado')
    w, h = SIZES.get(fmt, SIZES['16:9'])
    if preview: w, h = (w // 2) // 2 * 2, (h // 2) // 2 * 2
    log('Narração e tempos dos planos…')
    shots, voice, words, vinfo = plan_timeline(project, folder, ff, espeak_fn, log)
    total = len(voice) / AR
    # efeitos sonoros originais, posicionados pelos cortes e pelas palavras de dinheiro
    fxc = project.get('sfx') or {}
    cues = []
    if fxc.get('mode', 'auto') != 'off' and total > 0.5:
        try:
            cues = sfx.cue_sheet(shots, words, total, bpm=float(fxc.get('bpm', BPM_PADRAO)))
            fx = sfx.build(shots, words, total, bpm=float(fxc.get('bpm', BPM_PADRAO)),
                           volume=float(fxc.get('volume', 0.8)), cues=cues)
            n = min(len(fx), len(voice)); voice[:n] += fx[:n]
        except Exception as e:  # efeito é enfeite: nunca derruba a produção do vídeo
            log(f'efeitos sonoros ignorados ({e})')
    voice_wav = folder / 'voz.wav'; write_wav(voice_wav, voice)
    # legendas
    cap = project.get('captions', {}) or {}
    groups = caption_groups(words, 1 if cap.get('mode') == 'palavra' else int(cap.get('max_words') or 3), 40 if cap.get('mode') == 'caixa' else 22)
    ass = folder / 'legendas.ass'; srt = folder / 'legendas.srt'
    safe = write_kinetic_ass(groups, ass, w, h, fmt, cap.get('mode', 'destaque'), bool(cap.get('upper')))
    economico.write_srt(groups, srt)
    # música
    mus = project.get('music', {}) or {}; music_path = None
    if mus.get('mode', 'lofi') == 'lofi':
        changes = [sh['start'] for i, sh in enumerate(shots) if i and shots[i - 1]['act'] != sh['act'] and sh['act'] in ('virada', 'recompensa')]
        music_path = folder / 'trilha-lofi.wav'
        lofi.generate(total, music_path, bpm=int(mus.get('bpm', BPM_PADRAO)), act_changes=changes, seed=int(mus.get('seed', 7)))
    elif mus.get('mode') == 'arquivo' and mus.get('file') and (folder / mus['file']).is_file():
        music_path = folder / mus['file']
    mixed = economico.mix_audio(ff, voice_wav, music_path, folder / 'audio-final.wav', total, float(mus.get('volume', 0.22)))
    # imagens
    log('Preparando imagens e clipes…')
    z = economico.INTENSITY.get(project.get('intensity', 'leve'), 0.06) * (1.6 if tier in ('narrado', 'vivo', 'destaques') else 1)
    sources = []
    for i, sh in enumerate(shots):
        if sh['source'] == 'clipe':
            sources.append(None); continue
        img = sh['media'].get('image'); p = folder / img if img else None
        if p is None or not p.is_file():
            p = folder / 'provisorias' / f'plano-{sh["n"]:03}.jpg'; p.parent.mkdir(exist_ok=True)
            if not p.is_file(): placeholder.draw(sh['text'], sh['act'], 1920 if w >= h else 1080, 1080 if w >= h else 1920, sh['n']).save(p, quality=92)
            sh['placeholder'] = True
        sources.append((p, sh))
    open_src = {}
    def get(i):
        if i not in open_src:
            sh = shots[i]
            if sh['source'] == 'clipe': open_src[i] = ClipSource(ff, folder / sh['media']['clip'], w, h)
            else:
                p, _ = sources[i]
                open_src[i] = StillSource(p, w, h, z, sh['motion'], sh['act'], sh.get('effects') or [], seed=sh['n'])
        return open_src[i]
    vig = vignette(w, h, 0.28)
    punch_idx = {i for i, s in enumerate(shots)
                 if s.get('act') in PUNCH_ATO and (i == 0 or shots[i - 1].get('act') != s.get('act'))}
    err = (folder / 'ffmpeg.log').open('w'); out = folder / out_name
    cmd = [ff, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{w}x{h}', '-r', str(FPS), '-i', '-', '-i', str(mixed),
           '-vf', f"subtitles='{filter_path(ass)}'", '-map', '0:v', '-map', '1:a', '-t', f'{total:.3f}', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-maxrate', '5M', '-bufsize', '10M',
           '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=err)
    log('Renderizando quadros…'); nframes = math.ceil(total * FPS); cur = 0
    try:
        for n in range(nframes):
            t = n / FPS
            while cur + 1 < len(shots) and t >= shots[cur + 1]['start']:
                if cur - 1 in open_src: open_src.pop(cur - 1).close()
                cur += 1
            sh = shots[cur]; frame = get(cur).frame(t - sh['start'], sh['duration'], n)
            # dissolve centrado no corte, só na troca de ato
            nxt = shots[cur + 1] if cur + 1 < len(shots) else None
            if nxt and nxt['transition'] == 'dissolve' and t > nxt['start'] - DISSOLVE / 2:
                a = (t - (nxt['start'] - DISSOLVE / 2)) / DISSOLVE
                frame = Image.blend(frame, get(cur + 1).frame(t - nxt['start'], nxt['duration'], n), max(0.0, min(1.0, a)))
            elif sh['transition'] == 'dissolve' and cur and t < sh['start'] + DISSOLVE / 2:
                prev = shots[cur - 1]; a = (t - (sh['start'] - DISSOLVE / 2)) / DISSOLVE
                frame = Image.blend(get(cur - 1).frame(t - prev['start'], prev['duration'], n), frame, max(0.0, min(1.0, a)))
            if sh['source'] == 'imagem':
                frame = Image.fromarray((np.asarray(frame, np.float32) * vig).astype(np.uint8))
            if cur in punch_idx:
                local = t - sh['start']
                if 0 <= local < PUNCH_S:
                    frame = punch(frame, PUNCH_ATO[sh['act']] * (1 - local / PUNCH_S))
            proc.stdin.write(frame.tobytes())
    finally:
        proc.stdin.close(); proc.wait(timeout=1800); err.close()
        for s in open_src.values(): s.close()
    if proc.returncode: raise RuntimeError('Falha no FFmpeg ao montar o vídeo (ver ffmpeg.log).')
    elapsed = time.time() - t0
    meta = {'estilo': tier, 'formato': fmt, 'tamanho': [w, h], 'duracao_s': round(total, 2), 'planos': len(shots),
            'planos_com_clipe': sum(1 for s in shots if s['source'] == 'clipe'), 'planos_provisorios': sum(1 for s in shots if s.get('placeholder')),
            'voz': vinfo, 'legendas': {'modo': cap.get('mode', 'destaque'), **safe}, 'musica': 'lofi gerada por código' if mus.get('mode', 'lofi') == 'lofi' else mus.get('mode'),
            'efeitos_sonoros': len(cues), 'grade_de_corte_s': round(beat_grid(fmt, (project.get('music') or {}).get('bpm', BPM_PADRAO)), 3),
            'loudness_lufs': economico.loudness(ff, mixed), 'render_s': round(elapsed, 1), 'render_s_por_s_video': round(elapsed / max(1, total), 3)}
    (folder / 'render.json').write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding='utf-8')
    (folder / 'planos.json').write_text(json.dumps(shots, ensure_ascii=False, indent=2), encoding='utf-8')
    return out, meta
