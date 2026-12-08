"""Banners e imagens da landing a partir da arte original (arte-original/, gerada para o Feuilleton) + logo.
Uso: ../../venv-brand/bin/python gerar_banners.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

HERE = Path(__file__).resolve().parent; ART = HERE / 'arte-original'; OUT = HERE / 'saida'; PUB = HERE.parent / 'public'
INK, PAPER, CORAL, GOLD = (21, 19, 31), (245, 238, 223), (255, 91, 58), (244, 183, 64)

def font(name, size, axes=None):
    f = ImageFont.truetype(str(HERE / 'fontes' / name), size)
    if axes:
        try: f.set_variation_by_axes(axes)
        except Exception: pass
    return f

def serif(size): return font('Fraunces-Italic.ttf', size, [144, 700, 50, 1])   # opsz, wght, SOFT, WONK
def sans(size, w=500): return font('Inter.ttf', size, [14, w])

def logo(width, dark_bg=True):
    im = Image.open(OUT / ('logo-horizontal-claro.png' if dark_bg else 'logo-horizontal-escuro.png')).convert('RGBA')
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)

def cover(im, w, h):
    s = max(w / im.width, h / im.height); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2; return im.crop((x, y, x + w, y + h))

def gradient_left(w, h, color, start=0.0, end=0.65, max_a=245):
    g = Image.new('L', (w, 1))
    for x in range(w):
        t = x / w; a = max_a if t <= start else 0 if t >= end else int(max_a * (1 - (t - start) / (end - start)) ** 1.4)
        g.putpixel((x, 0), a)
    over = Image.new('RGBA', (w, h), color + (255,)); over.putalpha(g.resize((w, h))); return over

def film_strip(images, w, h, gap=18):
    """Faixa de quadros (os estilos) — usada no banner do YouTube."""
    strip = Image.new('RGBA', (w, h), INK + (255,)); n = len(images); fw = (w - gap * (n + 1)) // n
    for i, im in enumerate(images):
        f = cover(im.convert('RGB'), fw, h - 2 * gap); strip.paste(f, (gap + i * (fw + gap), gap))
    return strip

def main():
    scenes = [Image.open(ART / f) for f in ('lofi-cena-1-onibus.jpg', 'lofi-cena-2-celular.jpg', 'lofi-cena-3-cozinha.jpg', 'lofi-cena-4-amanhecer.jpg', 'lofi-cena-5-terraco.jpg')]
    estilos = {k: Image.open(ART / f'estilo-{k}.jpg') for k in ('ilustrado-quente', 'palito-explainer', 'palito-expressivo', 'animacao-3d')}
    tag = 'Histórias em capítulos, prontas para o seu canal.'

    # ---- OG 1200×630
    og = cover(scenes[0].convert('RGB'), 1200, 630).convert('RGBA'); og.alpha_composite(gradient_left(1200, 630, INK, 0.05, 0.75))
    d = ImageDraw.Draw(og); og.alpha_composite(logo(520), (64, 170))
    d.text((70, 330), tag, font=sans(34, 600), fill=PAPER)
    d.text((70, 384), 'Roteiro, imagens, voz, legenda e vídeo pronto.', font=sans(28, 400), fill=(214, 205, 190))
    d.rounded_rectangle((70, 450, 370, 512), 31, fill=CORAL); d.text((98, 463), 'Comece grátis', font=sans(30, 700), fill=PAPER)
    og.convert('RGB').save(OUT / 'og-1200x630.jpg', quality=90); og.convert('RGB').save(PUB / 'og.jpg', quality=88)

    # ---- YouTube 2560×1440 (área segura central 1546×423)
    yt = film_strip([scenes[0], estilos['ilustrado-quente'], scenes[3], estilos['palito-explainer'], scenes[4]], 2560, 1440, 26)
    yt = Image.blend(yt.convert('RGB'), Image.new('RGB', yt.size, INK), 0.45).convert('RGBA')
    band = Image.new('RGBA', (2560, 560), INK + (238,)); yt.alpha_composite(band, (0, 440))
    d = ImageDraw.Draw(yt); L = logo(900); yt.alpha_composite(L, ((2560 - L.width) // 2, 520))
    t = 'Novos capítulos toda semana'; tw = d.textlength(t, font=sans(54, 600)); d.text(((2560 - tw) / 2, 800), t, font=sans(54, 600), fill=GOLD)
    yt.convert('RGB').save(OUT / 'youtube-banner-2560x1440.jpg', quality=90)

    # ---- X (Twitter) 1500×500
    x = cover(scenes[4].convert('RGB'), 1500, 500).convert('RGBA'); x.alpha_composite(gradient_left(1500, 500, INK, 0.1, 0.8))
    d = ImageDraw.Draw(x); x.alpha_composite(logo(560), (300, 120)); d.text((310, 300), tag, font=sans(36, 600), fill=PAPER)
    x.convert('RGB').save(OUT / 'x-header-1500x500.jpg', quality=90)

    # ---- Instagram: post 1080×1350 e story 1080×1920; perfil = ícone 1080
    ig = Image.new('RGBA', (1080, 1350), INK + (255,)); ig.paste(cover(scenes[1].convert('RGB'), 1080, 760), (0, 0))
    ig.alpha_composite(Image.new('RGBA', (1080, 120), INK + (0,)), (0, 0)); d = ImageDraw.Draw(ig)
    ig.alpha_composite(logo(560), (60, 820))
    for i, line in enumerate(['Seu canal de histórias,', 'do roteiro ao vídeo pronto.']): d.text((64, 1010 + i * 70), line, font=serif(60), fill=PAPER)
    d.text((64, 1180), 'Narrado • Narrado Vivo • Destaques • Filme', font=sans(34, 600), fill=GOLD)
    ig.convert('RGB').save(OUT / 'instagram-post-1080x1350.jpg', quality=90)
    st = Image.new('RGBA', (1080, 1920), INK + (255,)); st.paste(cover(estilos['palito-expressivo'].convert('RGB'), 1080, 1300), (0, 0))
    grad = Image.new('L', (1, 400)); [grad.putpixel((0, y), int(255 * y / 399)) for y in range(400)]
    fade = Image.new('RGBA', (1080, 400), INK + (255,)); fade.putalpha(grad.resize((1080, 400))); st.alpha_composite(fade, (0, 900))
    d = ImageDraw.Draw(st); st.alpha_composite(logo(640), (220, 1360))
    t = 'Episódio novo. Continua…'; tw = d.textlength(t, font=serif(66)); d.text(((1080 - tw) / 2, 1560), t, font=serif(66), fill=PAPER)
    st.convert('RGB').save(OUT / 'instagram-story-1080x1920.jpg', quality=90)
    Image.open(OUT / 'icone-1024.png').convert('RGB').resize((1080, 1080), Image.LANCZOS).save(OUT / 'perfil-1080.png')

    # ---- landing: hero e galeria (webp leve) + imagens do modo demonstração
    (PUB / 'landing').mkdir(exist_ok=True); (PUB / 'demo').mkdir(exist_ok=True)
    cover(scenes[0].convert('RGB'), 1600, 900).save(PUB / 'landing' / 'hero.webp', quality=82)
    for k, im in estilos.items():
        w, h = (900, 1600) if im.height > im.width else (1280, 720); cover(im.convert('RGB'), w, h).save(PUB / 'landing' / f'estilo-{k}.webp', quality=80)
    for i, im in enumerate(scenes, 1):
        cover(im.convert('RGB'), 1280, 720).save(PUB / 'landing' / f'lofi-{i}.webp', quality=80)
        cover(im.convert('RGB'), 960, 540).save(PUB / 'demo' / f'cena-{i}.jpg', quality=82)
    # miniatura de exemplo (como o worker faz: imagem + texto grande)
    th = cover(scenes[1].convert('RGB'), 1280, 720).convert('RGBA'); th = Image.alpha_composite(th, gradient_left(1280, 720, INK, 0.0, 0.7, 200))
    d = ImageDraw.Draw(th); f = font('Inter.ttf', 120, [32, 900])
    for i, line in enumerate(['NINGUÉM', 'SABIA']): d.text((60, 190 + i * 140), line, font=f, fill=PAPER if i == 0 else GOLD, stroke_width=6, stroke_fill=INK)
    th.convert('RGB').save(PUB / 'demo' / 'thumb.jpg', quality=85); th.convert('RGB').save(OUT / 'thumbnail-exemplo-1280x720.jpg', quality=88)
    cover(scenes[0].convert('RGB').crop((560, 60, 1060, 560)), 512, 512).save(PUB / 'demo' / 'personagem.jpg', quality=85)
    print('banners ok')

if __name__ == '__main__':
    main()
