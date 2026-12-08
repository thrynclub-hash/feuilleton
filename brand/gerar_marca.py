"""Gera a marca do Feuilleton: ícone, wordmark (texto convertido em curvas, fonte Fraunces OFL), favicons e manifest.
Uso: ../../venv-brand/bin/python gerar_marca.py   (precisa de fonttools, uharfbuzz, cairosvg, pillow)"""
import io, json
from pathlib import Path
import cairosvg, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / 'saida'; PUB = HERE.parent / 'public'; APP = HERE.parent / 'src' / 'app'
OUT.mkdir(exist_ok=True); PUB.mkdir(exist_ok=True)
INK, PAPER, CORAL, GOLD, PLUM = '#15131F', '#F5EEDF', '#FF5B3A', '#F4B740', '#3A2A5C'

def text_path(text, font_file, axes, size):
    """Texto → (path SVG, largura, ascender) com kerning do HarfBuzz."""
    f = TTFont(font_file); inst = instancer.instantiateVariableFont(f, axes)
    buf = io.BytesIO(); inst.save(buf); data = buf.getvalue()
    face = hb.Face(data); font = hb.Font(face); upem = face.upem
    b = hb.Buffer(); b.add_str(text); b.guess_segment_properties(); hb.shape(font, b, {'kern': True, 'liga': True})
    tt = TTFont(io.BytesIO(data)); gs = tt.getGlyphSet(); order = tt.getGlyphOrder()
    s = size / upem; x = 0; d = []
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        pen = SVGPathPen(gs)
        gs[order[info.codepoint]].draw(TransformPen(pen, (s, 0, 0, -s, (x + pos.x_offset) * s, 0)))
        d.append(pen.getCommands()); x += pos.x_advance
    return ' '.join(d), x * s, tt['hhea'].ascent * s

ICON_INNER = f'''
  <path d="M136 96 H318 L392 170 V416 H136 Z" fill="{PAPER}"/>
  <path d="M318 96 V170 H392 Z" fill="{CORAL}"/>
  <g fill="{INK}">{''.join(f'<rect x="152" y="{y}" width="20" height="14" rx="4"/>' for y in (128, 176, 224, 272, 320, 368))}</g>
  <path d="M220 204 L220 336 L330 270 Z" fill="{CORAL}" stroke="{CORAL}" stroke-width="14" stroke-linejoin="round"/>'''

def icon_svg(bg=True, radius=112, pad=0):
    s = 512 + 2 * pad
    rect = f'<rect width="{s}" height="{s}" rx="{radius}" fill="{INK}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {s} {s}" width="{s}" height="{s}">{rect}<g transform="translate({pad} {pad})">{ICON_INNER}</g></svg>'

def main():
    fonte = HERE / 'fontes' / 'Fraunces-Italic.ttf'
    d, w, asc = text_path('Feuilleton', fonte, {'wght': 700, 'opsz': 144, 'SOFT': 50, 'WONK': 1}, 200)
    files = {}
    # ícone
    files['icone.svg'] = icon_svg()
    files['icone-sem-fundo.svg'] = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="120 80 290 352">{ICON_INNER}</svg>'
    # wordmark só texto (claro e escuro) e logo completo (ícone + texto)
    H = 260; tw = w + 40
    for nome, cor in (('wordmark-claro.svg', PAPER), ('wordmark-escuro.svg', INK)):
        files[nome] = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {tw:.0f} {H}" width="{tw:.0f}" height="{H}"><path transform="translate(14 {asc*0.80:.1f})" d="{d}" fill="{cor}"/></svg>'
    LW = 300 + tw
    for nome, cor in (('logo-horizontal-claro.svg', PAPER), ('logo-horizontal-escuro.svg', INK)):
        files[nome] = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {LW:.0f} {H}" width="{LW:.0f}" height="{H}">'
                       f'<g transform="translate(0 0) scale(0.508)">{icon_svg()[icon_svg().index(">")+1:-6]}</g>'
                       f'<path transform="translate(290 {asc*0.80:.1f})" d="{d}" fill="{cor}"/></svg>')
    for k, v in files.items(): (OUT / k).write_text(v, encoding='utf-8')
    # app/icon.svg (favicon SVG moderno) + public
    (APP / 'icon.svg').write_text(files['icone.svg'], encoding='utf-8')
    for k in ('logo-horizontal-claro.svg', 'logo-horizontal-escuro.svg', 'icone.svg', 'icone-sem-fundo.svg', 'wordmark-claro.svg'):
        (PUB / 'marca').mkdir(exist_ok=True); (PUB / 'marca' / k).write_text(files[k], encoding='utf-8')
    # PNGs
    def png(svg, size, path):
        cairosvg.svg2png(bytestring=svg.encode(), write_to=str(path), output_width=size, output_height=size)
    for s in (16, 32, 48, 64, 180, 192, 512, 1024): png(files['icone.svg'], s, OUT / f'icone-{s}.png')
    png(icon_svg(radius=0, pad=64), 512, OUT / 'icone-maskable-512.png')       # área segura de 80% para Android
    png(icon_svg(radius=0, pad=64), 192, OUT / 'icone-maskable-192.png')
    png(icon_svg(radius=0), 180, APP / 'apple-icon.png')                       # iOS arredonda sozinho
    for s, n in ((192, 'icon-192.png'), (512, 'icon-512.png')): png(files['icone.svg'], s, PUB / n)
    png(icon_svg(radius=0, pad=64), 512, PUB / 'icon-maskable-512.png')
    imgs = [Image.open(OUT / f'icone-{s}.png').convert('RGBA') for s in (16, 32, 48, 64)]
    imgs[-1].save(APP / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48), (64, 64)], append_images=imgs[:-1])
    (APP / 'favicon.ico').replace(APP / 'favicon.ico')
    cairosvg.svg2png(bytestring=files['logo-horizontal-claro.svg'].encode(), write_to=str(OUT / 'logo-horizontal-claro.png'), output_width=1600)
    cairosvg.svg2png(bytestring=files['logo-horizontal-escuro.svg'].encode(), write_to=str(OUT / 'logo-horizontal-escuro.png'), output_width=1600)
    manifest = {'name': 'Feuilleton', 'short_name': 'Feuilleton', 'description': 'Fábrica de histórias em vídeo para o seu canal.',
                'start_url': '/app', 'display': 'standalone', 'background_color': INK, 'theme_color': INK, 'lang': 'pt-BR',
                'icons': [{'src': '/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
                          {'src': '/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
                          {'src': '/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}
    (PUB / 'manifest.webmanifest').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    json.dump({'texto_largura': w, 'ascender': asc}, open(OUT / 'medidas.json', 'w'))
    print('marca ok:', sorted(p.name for p in OUT.iterdir()))

if __name__ == '__main__':
    main()
