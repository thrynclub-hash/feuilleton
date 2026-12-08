"""Imagens PROVISÓRIAS desenhadas por código para testar a montagem sem gastar nada.
Não substituem as ilustrações do Gemini/Flow: servem só para ver ritmo, cor por ato, movimento e legenda.
Cada imagem leva a marca 'PROVISÓRIA' no canto."""
import hashlib, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont

PAL = {  # céu/fundo topo, fundo base, destaque, pele/sombra
    'dor': ((44, 58, 84), (92, 108, 132), (150, 170, 200)),
    'correria': ((52, 62, 80), (120, 128, 140), (120, 200, 255)),
    'virada': ((84, 70, 92), (226, 150, 96), (255, 196, 120)),
    'recompensa': ((250, 170, 96), (255, 222, 160), (255, 240, 200)),
}
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def _font(size):
    try: return ImageFont.truetype(FONT, size)
    except OSError: return ImageFont.load_default()

def _grad(w, h, top, bot):
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / max(1, h - 1); d.line([(0, y), (w, y)], fill=tuple(int(top[i] * (1 - t) + bot[i] * t) for i in range(3)))
    return im

def _character(d, cx, base, s, act, phone=False):
    """Personagem original: gorro laranja, jaqueta azul-marinho. s = escala."""
    skin = (214, 160, 120) if act in ('virada', 'recompensa') else (176, 140, 118)
    d.rounded_rectangle([cx - 70 * s, base - 150 * s, cx + 70 * s, base + 40 * s], radius=int(40 * s), fill=(34, 48, 86))  # jaqueta
    d.rectangle([cx - 14 * s, base - 150 * s, cx + 14 * s, base - 40 * s], fill=(235, 235, 235))                         # camiseta
    d.ellipse([cx - 45 * s, base - 250 * s, cx + 45 * s, base - 150 * s], fill=skin)                                         # rosto
    d.chord([cx - 50 * s, base - 270 * s, cx + 50 * s, base - 190 * s], 180, 360, fill=(236, 120, 40))                     # gorro
    d.rectangle([cx - 50 * s, base - 232 * s, cx + 50 * s, base - 218 * s], fill=(214, 100, 30))
    eye = 4 * s
    d.ellipse([cx - 20 * s - eye, base - 200 * s - eye, cx - 20 * s + eye, base - 200 * s + eye], fill=(30, 30, 40))
    d.ellipse([cx + 18 * s - eye, base - 200 * s - eye, cx + 18 * s + eye, base - 200 * s + eye], fill=(30, 30, 40))
    mouth = (cx - 14 * s, base - 178 * s, cx + 14 * s, base - 165 * s)
    d.arc(mouth, 20 if act in ('virada', 'recompensa') else 200, 160 if act in ('virada', 'recompensa') else 340, fill=(90, 50, 40), width=max(2, int(3 * s)))
    if phone:
        d.rounded_rectangle([cx + 20 * s, base - 140 * s, cx + 70 * s, base - 50 * s], radius=int(8 * s), fill=(20, 20, 26))
        d.rounded_rectangle([cx + 25 * s, base - 134 * s, cx + 65 * s, base - 56 * s], radius=int(6 * s), fill=(150, 220, 255))

def draw(text, act, w=1920, h=1080, n=1, seed='fabrica'):
    low = text.lower(); pal = PAL.get(act, PAL['dor'])
    im = _grad(w, h, pal[0], pal[1]); d = ImageDraw.Draw(im); s = h / 1080
    rnd = int(hashlib.sha256(f'{seed}:{n}:{text}'.encode()).hexdigest(), 16)
    if any(k in low for k in ('ônibus', 'onibus', 'metrô', 'trem')):
        d.rectangle([0, int(h * 0.62), w, h], fill=(40, 44, 56))
        for i in range(3):
            x0 = int(w * (0.06 + i * 0.32)); d.rounded_rectangle([x0, int(h * 0.12), x0 + int(w * 0.27), int(h * 0.55)], radius=int(30 * s), fill=pal[2], outline=(30, 34, 44), width=int(14 * s))
            for k in range(14):
                xx = x0 + (rnd >> (k + i)) % int(w * 0.27); d.line([xx, int(h * 0.14), xx - 18 * s, int(h * 0.53)], fill=(220, 230, 255), width=2)
        _character(d, w * 0.5, h * 0.98, 1.9 * s, act, phone=True)
    elif any(k in low for k in ('celular', 'pix', 'notificação', 'aplicativo', 'app')):
        d.rounded_rectangle([w * 0.36, h * 0.08, w * 0.64, h * 1.05], radius=int(60 * s), fill=(18, 18, 24))
        d.rounded_rectangle([w * 0.375, h * 0.12, w * 0.625, h * 1.02], radius=int(44 * s), fill=(28, 32, 44))
        for i in range(3 if 'pix' in low or act in ('virada', 'recompensa') else 1):
            y = h * (0.25 + i * 0.17)
            d.rounded_rectangle([w * 0.39, y, w * 0.61, y + h * 0.13], radius=int(20 * s), fill=(240, 244, 248))
            d.ellipse([w * 0.40, y + h * 0.03, w * 0.40 + h * 0.07, y + h * 0.10], fill=(50, 190, 140) if act != 'dor' else (220, 80, 80))
            d.text((w * 0.40 + h * 0.09, y + h * 0.035), ('Pix recebido  +R$ %d' % (30 * (i + 1))) if act != 'dor' else 'Boleto vence hoje', font=_font(int(26 * s)), fill=(30, 30, 40))
    elif any(k in low for k in ('notebook', 'computador', 'noite', 'madrugada')):
        d.rectangle([0, int(h * 0.68), w, h], fill=(70, 52, 44))
        d.polygon([(w * 0.30, h * 0.68), (w * 0.70, h * 0.68), (w * 0.66, h * 0.36), (w * 0.34, h * 0.36)], fill=(30, 34, 40))
        d.polygon([(w * 0.33, h * 0.66), (w * 0.67, h * 0.66), (w * 0.64, h * 0.39), (w * 0.36, h * 0.39)], fill=(160, 220, 255))
        d.ellipse([w * 0.78, h * 0.56, w * 0.86, h * 0.70], fill=(240, 240, 240)); d.ellipse([w * 0.79, h * 0.57, w * 0.85, h * 0.62], fill=(90, 60, 40))
        _character(d, w * 0.18, h * 1.05, 1.6 * s, act)
    elif any(k in low for k in ('cidade', 'rua', 'prédio', 'trabalho', 'escritório', 'chefe')):
        for i in range(9):
            bw = w * 0.11; x0 = i * w * 0.115; bh = h * (0.35 + ((rnd >> i) % 40) / 100)
            d.rectangle([x0, h - bh, x0 + bw, h], fill=tuple(max(0, c - 40) for c in pal[0]))
            for r in range(int(bh // (40 * s))):
                for c in range(3):
                    if (rnd >> (i * 7 + r + c)) & 1: d.rectangle([x0 + 14 * s + c * bw / 3.3, h - bh + 18 * s + r * 40 * s, x0 + 34 * s + c * bw / 3.3, h - bh + 34 * s + r * 40 * s], fill=pal[2])
        _character(d, w * 0.5, h * 1.02, 1.5 * s, act)
    else:  # casa/cozinha/quarto ou genérico: janela com luz + personagem
        d.rectangle([w * 0.58, h * 0.12, w * 0.92, h * 0.62], fill=pal[2], outline=(60, 50, 50), width=int(16 * s))
        d.line([w * 0.75, h * 0.12, w * 0.75, h * 0.62], fill=(60, 50, 50), width=int(10 * s))
        if act in ('virada', 'recompensa'):
            d.ellipse([w * 0.80, h * 0.18, w * 0.88, h * 0.32], fill=(255, 230, 150))
        d.rectangle([0, int(h * 0.74), w, h], fill=tuple(max(0, c - 70) for c in pal[1]))
        _character(d, w * 0.36, h * 1.02, 2.0 * s, act, phone='celular' in low)
    im = im.filter(ImageFilter.GaussianBlur(0.6))
    d = ImageDraw.Draw(im); tag = f'PROVISÓRIA · plano {n} · troque pela ilustração do Gemini/Flow'
    d.rounded_rectangle([20 * s, 20 * s, 48 * s + d.textlength(tag, font=_font(int(26 * s))), 70 * s], radius=int(12 * s), fill=(0, 0, 0))
    d.text((34 * s, 30 * s), tag, font=_font(int(26 * s)), fill=(255, 210, 90))
    return im
