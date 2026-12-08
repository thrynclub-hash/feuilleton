"""Pilotos locais (6 s, 9:16) da historinha bíblica 'O Senhor é meu pastor'.

Renderizados SEM IA paga: frames desenhados por código (PIL) nos 4 tratamentos
/cartoon, 2D, 3D, filme), voz pt-BR real via edge-tts e, nas versões COM fala,
boca animada no ritmo das palavras (WordBoundary do TTS) = lip sync simulado.
Uso:  python -m scripts.pilotos_biblia_local [cartoon-com|2d-sem|...]  (na pasta worker/)
"""
import asyncio, json, math, os, random, shutil, subprocess, sys, wave
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
ROOT = HERE.parent
OUT = ROOT / 'pilotos-biblia'
AUD = OUT / '_audio'
W, H, FPS, DUR = 720, 1280, 25, 6.0
NF = int(FPS * DUR)
FRASE = 'O Senhor é meu pastor.'
FPS_F = 25

FONT_BIG = None
FONT_CAP = None


def fonte(size):
    p = Path(os.environ.get('WINDIR', r'C:\Windows')) / 'Fonts' / 'arialbd.ttf'
    return ImageFont.truetype(str(p), size) if p.is_file() else ImageFont.load_default()


PAL = {
    'cartoon': dict(top=(62, 158, 238), mid=(138, 212, 242), hor=(255, 216, 132), sun=(255, 222, 92),
                    far=(92, 196, 112), near=(58, 168, 86), path=(238, 214, 160),
                    skin=(255, 206, 158), hair=(112, 62, 36), tunic=(246, 224, 178), belt=(150, 96, 52),
                    sheep=(252, 252, 246), sheep_face=(110, 88, 74), out=(38, 28, 22), outw=6, grain=0, blur_bg=0),
    '2d': dict(top=(96, 132, 178), mid=(178, 192, 190), hor=(250, 206, 146), sun=(255, 228, 172),
               far=(122, 158, 126), near=(94, 140, 104), path=(232, 204, 158),
               skin=(242, 199, 160), hair=(112, 76, 52), tunic=(236, 216, 176), belt=(140, 102, 66),
               sheep=(246, 242, 232), sheep_face=(104, 90, 78), out=None, outw=0, grain=13, blur_bg=1.2),
    '3d': dict(top=(58, 108, 176), mid=(150, 186, 210), hor=(255, 192, 108), sun=(255, 214, 120),
               far=(84, 144, 98), near=(64, 126, 80), path=(226, 196, 146),
               skin=(238, 190, 150), hair=(96, 60, 38), tunic=(232, 208, 166), belt=(128, 88, 52),
               sheep=(248, 244, 236), sheep_face=(98, 80, 68), out=None, outw=0, grain=5, blur_bg=3),
    'filme': dict(top=(88, 108, 132), mid=(166, 172, 168), hor=(232, 182, 126), sun=(250, 214, 150),
                  far=(102, 122, 102), near=(86, 112, 86), path=(214, 190, 148),
                  skin=(232, 186, 146), hair=(92, 58, 36), tunic=(224, 200, 158), belt=(116, 82, 54),
                  sheep=(240, 236, 226), sheep_face=(94, 78, 66), out=None, outw=0, grain=26, blur_bg=1),
}


# ------------------------------------------------------------------- fundo
def gradiente(c_topo, c_meio, c_hor, ate=800):
    img = Image.new('RGB', (W, H))
    d = ImageDraw.Draw(img)
    for y in range(ate):
        if y < ate // 2:
            a, b, k = c_topo, c_meio, y / (ate // 2)
        else:
            a, b, k = c_meio, c_hor, (y - ate // 2) / (ate - ate // 2)
        d.line([(0, y), (W, y)], fill=tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3)))
    for y in range(ate, H):
        d.line([(0, y), (W, y)], fill=c_hor)
    return img


def colina(d, base, amp, cor, topo_off=0):
    pts = []
    for x in range(0, W + 20, 20):
        pts.append((x, base + math.sin(x / 190.0 + topo_off) * amp + math.sin(x / 57.0) * amp * 0.25))
    pts += [(W, H), (0, H)]
    d.polygon(pts, fill=cor)


def fundo(estilo, close=False):
    p = PAL[estilo]
    img = gradiente(p['top'], p['mid'], p['hor'], 800)
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    sx, sy = (120, 300) if close else (505, 415)
    for r, a in ((150, 26), (105, 45), (72, 80)):
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=p['sun'] + (a,))
    d.ellipse([sx - 48, sy - 48, sx + 48, sy + 48], fill=p['sun'] + (255,))
    for cx, cy, s in ((150, 150, 1), (520, 110, 0.8), (330, 210, 0.6)):
        for dx, dy, rx, ry in ((-60, 0, 62, 20), (0, -14, 72, 26), (62, 2, 56, 18)):
            d.ellipse([cx + dx * s - rx * s, cy + dy * s - ry * s, cx + dx * s + rx * s, cy + dy * s + ry * s], fill=(255, 255, 255, 150))
    img = Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB')
    d = ImageDraw.Draw(img)
    if not close:
        # casinhas de Belém ao longe
        for hx, hy, hw in ((70, 700, 54), (140, 722, 40), (30, 736, 34)):
            d.rectangle([hx, hy, hx + hw, hy + 26], fill=tuple(max(0, c - 42) for c in p['hor']))
            d.polygon([(hx - 4, hy), (hx + hw / 2, hy - 16), (hx + hw + 4, hy)], fill=tuple(max(0, c - 70) for c in p['hor']))
    colina(d, 720 if close else 700, 34, p['far'], 1.3)
    colina(d, 880 if close else 850, 30, p['near'], 3.1)
    if not close:
        d.polygon([(300, H), (392, 975), (430, 975), (470, H)], fill=p['path'])
        rng = random.Random(4)
        for _ in range(46):
            x, y = rng.uniform(20, W - 20), rng.uniform(980, H - 30)
            d.line([(x, y), (x + rng.uniform(-7, 7), y - rng.uniform(12, 24))], fill=tuple(max(0, c - 34) for c in p['near']), width=3)
    if p['blur_bg']:
        img = img.filter(ImageFilter.GaussianBlur(p['blur_bg']))
    return img


# ------------------------------------------------------------------- personagens
def ovelha(d, p, cx, cy, s=1.0, bob=0):
    ow = p['outw']
    col = p['sheep']
    for dx, dy, r in ((-52, -6, 30), (-26, -22, 34), (4, -26, 36), (34, -20, 34), (56, -4, 29), (-40, 14, 30), (0, 6, 38), (42, 14, 30)):
        d.ellipse([cx + (dx - r) * s, cy + bob + (dy - r) * s, cx + (dx + r) * s, cy + bob + (dy + r) * s],
                  fill=col, outline=p['out'], width=ow)
    d.ellipse([cx + 52 * s, cy + bob - 22 * s, cx + 108 * s, cy + bob + 30 * s], fill=p['sheep_face'], outline=p['out'], width=ow)
    d.ellipse([cx + 74 * s, cy + bob - 26 * s, cx + 104 * s, cy + bob + 6 * s], fill=col, outline=p['out'], width=max(1, ow - 2))
    d.ellipse([cx + 84 * s, cy + bob - 8 * s, cx + 96 * s, cy + bob + 4 * s], fill=(30, 22, 18))
    for lx in (-34, -12, 28, 48):
        d.line([(cx + lx * s, cy + bob + 24 * s), (cx + lx * s, cy + bob + 58 * s)], fill=p['sheep_face'], width=max(3, int(7 * s)))


def menino_longe(d, p, cx, base, t):
    bob = math.sin(t * 1.6) * 2
    ow = p['outw']
    # sombra
    d.ellipse([cx - 95, base - 14, cx + 110, base + 16], fill=(0, 0, 0))
    # cajado
    d.line([(cx + 96, base - 372 + bob), (cx + 58, base - 6)], fill=(122, 82, 44), width=13)
    d.arc([cx + 62, base - 412 + bob, cx + 122, base - 352 + bob], start=270, end=80, fill=(122, 82, 44), width=12)
    # pernas e sandálias
    d.rectangle([cx - 38, base - 96, cx - 8, base - 4], fill=p['skin'], outline=p['out'], width=ow)
    d.rectangle([cx + 12, base - 96, cx + 42, base - 4], fill=p['skin'], outline=p['out'], width=ow)
    d.rectangle([cx - 46, base - 12, cx + 2, base + 2], fill=(146, 96, 54), outline=p['out'], width=ow)
    d.rectangle([cx + 6, base - 12, cx + 54, base + 2], fill=(146, 96, 54), outline=p['out'], width=ow)
    # túnica
    d.polygon([(cx - 52, base - 252 + bob), (cx + 52, base - 252 + bob), (cx + 80, base - 78 + bob), (cx - 80, base - 78 + bob)],
              fill=p['tunic'], outline=p['out'], width=ow)
    d.rectangle([cx - 68, base - 168 + bob, cx + 68, base - 142 + bob], fill=p['belt'], outline=p['out'], width=ow)
    # braços
    d.line([(cx - 50, base - 236 + bob), (cx - 84, base - 130 + bob)], fill=p['skin'], width=20)
    d.line([(cx + 50, base - 236 + bob), (cx + 88, base - 300 + bob)], fill=p['skin'], width=20)
    # cabeça: cabelo cacheado visto de costas/3⁄4
    hy = base - 302 + bob
    d.ellipse([cx - 47, hy - 52, cx + 47, hy + 20], fill=p['hair'], outline=p['out'], width=ow)
    d.ellipse([cx - 41, hy - 24, cx + 41, hy + 44], fill=p['skin'], outline=p['out'], width=ow)
    for dx, dy, r in ((-28, -38, 12), (-8, -46, 13), (14, -44, 12), (32, -34, 11), (-36, -24, 10), (38, -20, 10)):
        d.ellipse([cx + dx - r, hy + dy - r, cx + dx + r, hy + dy + r], fill=p['hair'], outline=p['out'], width=max(1, ow - 2))


def menino_close(d, p, t, boca):
    bob = math.sin(t * 1.8) * 3
    ow = p['outw']
    cx, cy = 355, 478 + bob
    # pescoço primeiro (a túnica cobre a base, sem moldura em volta)
    d.rectangle([cx - 44, cy + 118, cx + 44, cy + 252], fill=p['skin'])
    cor_linha = p['out'] or tuple(max(0, c - 64) for c in p['skin'])
    d.line([(cx - 44, cy + 132), (cx - 44, cy + 224)], fill=cor_linha, width=5)
    d.line([(cx + 44, cy + 132), (cx + 44, cy + 224)], fill=cor_linha, width=5)
    # túnica
    d.polygon([(245, 662 + bob), (465, 662 + bob), (570, 1280), (140, 1280)], fill=p['tunic'], outline=p['out'], width=ow)
    d.polygon([(320, 665 + bob), (390, 665 + bob), (355, 825 + bob)], fill=p['skin'])
    d.line([(355, 825 + bob), (355, 1280)], fill=p['belt'], width=8)
    # cabeça
    # massa de cabelo atrás da cabeça + cachos no topo
    d.ellipse([cx - 160, cy - 192, cx + 160, cy + 36], fill=p['hair'], outline=p['out'], width=ow)
    d.ellipse([cx - 148, cy - 152, cx + 148, cy + 168], fill=p['skin'], outline=p['out'], width=ow)
    for dx, dy, r in ((-128, -138, 30), (-84, -162, 34), (-32, -176, 34), (24, -174, 34), (82, -160, 32), (126, -134, 30), (-148, -100, 25), (148, -98, 25), (-58, -150, 29), (56, -152, 29)):
        d.ellipse([cx + dx - r, cy + dy - r, cx + dx + r, cy + dy + r], fill=p['hair'], outline=p['out'], width=max(1, ow - 2))
    d.ellipse([cx - 168, cy - 32, cx - 128, cy + 28], fill=p['skin'], outline=p['out'], width=ow)
    d.ellipse([cx + 128, cy - 32, cx + 168, cy + 28], fill=p['skin'], outline=p['out'], width=ow)
    # bochechas
    for bx in (cx - 112, cx + 72):
        d.ellipse([bx, cy + 52, bx + 44, cy + 88], fill=(246, 150, 130))
    # cajado na extrema direita
    d.line([(660, 640), (636, 1280)], fill=(122, 82, 44), width=20)
    d.arc([608, 562, 706, 674], start=270, end=85, fill=(122, 82, 44), width=18)
    # bochechas
    for ex in (cx - 62, cx + 42):
        d.ellipse([ex, cy - 34, ex + 40, cy + 2], fill=(255, 255, 255), outline=p['out'], width=max(1, ow - 2))
        d.ellipse([ex + 12, cy - 24, ex + 30, cy - 4], fill=(42, 28, 20))
        d.arc([ex - 4, cy - 62, ex + 46, cy - 30], start=200, end=340, fill=p['hair'], width=7)
    d.arc([cx - 16, cy + 6, cx + 16, cy + 44], start=30, end=150, fill=tuple(max(0, c - 52) for c in p['skin']), width=6)
    # boca: abre/fecha (lip sync)
    mw = 92
    if boca < 0.06:
        d.arc([cx - mw // 2, cy + 62, cx + mw // 2, cy + 112], start=15, end=165, fill=(150, 72, 60), width=8)
    else:
        mh = int(6 + boca * 58)
        d.ellipse([cx - mw // 2, cy + 76 - mh // 2, cx + mw // 2, cy + 76 + mh // 2], fill=(128, 46, 42), outline=(110, 52, 48), width=3)
        d.ellipse([cx - 26, cy + 76 + mh // 2 - 16, cx + 26, cy + 76 + mh // 2 + 2], fill=(232, 120, 110))


# ------------------------------------------------------------------- áudio (edge-tts)
async def voz(texto, voz_nome, rate, pitch, tag):
    AUD.mkdir(parents=True, exist_ok=True)
    mp3, js = AUD / f'{tag}.mp3', AUD / f'{tag}.json'
    if mp3.is_file() and js.is_file():
        return mp3, json.loads(js.read_text(encoding='utf-8'))
    import edge_tts
    comm = edge_tts.Communicate(texto, voz_nome, rate=rate, pitch=pitch)
    bounds = []
    with open(mp3, 'wb') as f:
        async for ch in comm.stream():
            if ch['type'] == 'audio':
                f.write(ch['data'])
            elif ch['type'] == 'WordBoundary':
                bounds.append(dict(texto=ch['text'], inicio=ch['offset'] / 1e7, dur=ch['duration'] / 1e7))
    if not bounds:
        # sem eventos por palavra: estima pela duração do áudio, peso por palavra
        saida = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(mp3)],
                               capture_output=True, text=True)
        total = float(saida.stdout.strip() or 2.2)
        palavras = texto.split()
        pesos = {'O': 0.6, 'Senhor': 1.9, 'é': 0.9, 'meu': 1.1, 'pastor.': 2.2}
        soma = sum(pesos.get(w, 1.0) for w in palavras)
        ini = 0.12
        util = max(0.8, total - 0.35)
        for w in palavras:
            dur = util * pesos.get(w, 1.0) / soma
            bounds.append(dict(texto=w, inicio=ini, dur=dur * 0.92))
            ini += dur
    js.write_text(json.dumps(bounds, ensure_ascii=False), encoding='utf-8')
    return mp3, bounds


def wav_6s(mp3, tag):
    """mp3 -> wav mono 48k de exatamente 6 s, fala começando em 0,35 s."""
    wav = AUD / f'{tag}.wav'
    tmp = AUD / f'{tag}-raw.wav'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(mp3), '-ac', '1', '-ar', str(48000), str(tmp)], check=True)
    with wave.open(str(tmp), 'rb') as wf:
        frames = wf.readframes(wf.getnframes())
    import numpy as np
    x = np.frombuffer(frames, dtype=np.int16).astype(np.float32)
    y = np.zeros(int(48000 * DUR), np.float32)
    ini = int(0.35 * 48000)
    n = min(len(x), len(y) - ini)
    y[ini:ini + n] = x[:n]
    fo = int(0.4 * 48000)
    y[-fo:] *= np.linspace(1, 0, fo).astype(np.float32)
    with wave.open(str(wav), 'wb') as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(48000)
        wf.writeframes(np.clip(y, -32768, 32767).astype(np.int16).tobytes())
    return wav, ini / 48000


def boca_em(t, bounds, off):
    sil = {'O': 1, 'Senhor': 2, 'é': 1, 'meu': 1, 'pastor.': 2}
    for b in bounds:
        ini, fim = b['inicio'] + off, b['inicio'] + off + b['dur']
        if ini <= t < fim:
            k = (t - ini) / max(0.01, b['dur'])
            s = sil.get(b['texto'], 1)
            return 0.25 + 0.75 * abs(math.sin(math.pi * k * s))
    return 0.0


# ------------------------------------------------------------------- legenda
def legenda(img, t, bounds, off):
    palavras = ['O', 'Senhor', 'é', 'meu', 'pastor.']
    atual = -1
    for i, b in enumerate(bounds):
        if b['inicio'] + off <= t < b['inicio'] + off + b['dur']:
            atual = i
    f = fonte(46)
    larguras = []
    d0 = ImageDraw.Draw(img)
    for w in palavras:
        bb = d0.textbbox((0, 0), w, font=f)
        larguras.append(bb[2] - bb[0])
    total = sum(larguras) + 18 * (len(palavras) - 1)
    x = (W - total) // 2
    y = H - 178
    d0.rounded_rectangle([x - 26, y - 16, x + total + 26, y + 66], radius=22, fill=(0, 0, 0, 165))
    for i, w in enumerate(palavras):
        cor = (255, 214, 92) if i == atual else (255, 255, 255)
        d0.text((x, y), w, font=f, fill=cor)
        x += larguras[i] + 18
    return img


# ------------------------------------------------------------------- render
def vinheta(img, estilo):
    p = PAL[estilo]
    if estilo == 'filme':
        img = ImageEnhance.Contrast(img).enhance(1.09)
        img = ImageEnhance.Color(img).enhance(0.84)
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, W, 92], fill=(0, 0, 0))
        d.rectangle([0, H - 92, W, H], fill=(0, 0, 0))
    elif estilo == 'cartoon':
        img = ImageEnhance.Color(img).enhance(1.14)
    elif estilo == '3d':
        img = ImageEnhance.Color(img).enhance(1.08)
        img = ImageEnhance.Contrast(img).enhance(1.03)
    if p['grain']:
        noise = Image.frombytes('L', (W, H), os.urandom(W * H))
        img = ImageChops.add(img.convert('L'), noise.point(lambda v: int(v * p['grain'] / 255)), scale=1.0, offset=-p['grain'] // 2).convert('RGB') \
            if False else img
        # grão suave por mistura
        base = img.convert('RGBA')
        nz = noise.convert('RGBA')
        img = Image.blend(base, ImageChops.overlay(base, nz), p['grain'] / 220.0).convert('RGB')
    return img


def zoom(img, fator, fx=0.5, fy=0.52):
    nw, nh = int(W * fator), int(H * fator)
    big = img.resize((nw, nh), Image.Resampling.BILINEAR)
    l = int((nw - W) * fx); t = int((nh - H) * fy)
    return big.crop((l, t, l + W, t + H))


def render(estilo, com_fala, mp3, bounds):
    p = PAL[estilo]
    wav, off = wav_6s(mp3, 'davi' if com_fala else 'narrador')
    bg = fundo(estilo, close=com_fala)
    nome = f"{estilo}-{'com' if com_fala else 'sem'}-lipsync.mp4"
    out = OUT / nome
    cmd = ['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
           '-r', str(FPS), '-i', '-', '-i', str(wav),
           '-filter:a', 'loudnorm=I=-14:TP=-1.5:LRA=11',
           '-map', '0:v', '-map', '1:a', '-t', str(DUR),
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
           '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(out)]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    try:
        for n in range(NF):
            t = n / FPS_F
            img = bg.copy()
            d = ImageDraw.Draw(img)
            if com_fala:
                menino_close(d, p, t, boca_em(t, bounds, off))
                ovelha(d, p, 535, 1078 if estilo == 'filme' else 1138, 0.95, bob=math.sin(t * 2.2) * 3)
            else:
                menino_longe(d, p, 435, 1025, t)
                ovelha(d, p, 215, 952, 1.0, bob=math.sin(t * 2.0 + 1) * 2)
            img = zoom(img, 1.0 + 0.07 * (t / DUR), fy=0.48 if com_fala else 0.55)
            if not com_fala:
                img = legenda(img, t, bounds, off)
            img = vinheta(img, estilo)
            proc.stdin.write(img.tobytes())
    finally:
        proc.stdin.close(); proc.wait()
    if proc.returncode != 0:
        raise RuntimeError(f'ffmpeg falhou em {nome}')
    print('ok', out, out.stat().st_size // 1024, 'KB', flush=True)
    return out


def main():
    global FONT_BIG, FONT_CAP
    FONT_BIG, FONT_CAP = fonte(46), fonte(46)
    OUT.mkdir(parents=True, exist_ok=True)
    so = sys.argv[1] if len(sys.argv) > 1 else ''
    mp3_n, b_n = asyncio.run(voz(FRASE, 'pt-BR-AntonioNeural', '-8%', '+0Hz', 'narrador'))
    mp3_d, b_d = asyncio.run(voz(FRASE, 'pt-BR-AntonioNeural', '+2%', '+18Hz', 'davi'))
    print('bounds narrador:', b_n, flush=True)
    print('bounds davi:', b_d, flush=True)
    for estilo in ('cartoon', '2d', '3d', 'filme'):
        for com in (False, True):
            tag = f"{estilo}-{'com' if com else 'sem'}"
            if so and so not in tag:
                continue
            render(estilo, com, mp3_d if com else mp3_n, b_d if com else b_n)


if __name__ == '__main__':
    main()
