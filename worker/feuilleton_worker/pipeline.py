"""Execução dos jobs: script, produce, regen_image, regen_clip, render.
Cada chamada paga é cobrada na hora (job_charge) dentro do teto reservado; o que sobrar volta no job_finish.
Tudo é retomável: o que já foi gerado (imagem/clipe salvo no projeto) não é gerado de novo numa nova tentativa."""
import io, math, shutil, time, zlib
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from . import catalog, prompts
from .pricing import clip_duration
from .providers import gemini, fal_video, NotConfigured
from .engine import montagem, voz

FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

class Providers:
    """Fachada dos fornecedores (trocada por falsos nos testes e na amostra local)."""
    def __init__(self, s):
        self.s = s
    def script(self, system, prompt, schema):
        return gemini.generate_json(self.s.gemini_key, self.s.gemini_text_model, system, prompt, schema)
    def image(self, prompt, aspect, refs):
        return gemini.generate_image(self.s.gemini_key, self.s.gemini_image_model, prompt, aspect, refs)
    def video(self, model, prompt, image_url, seconds, aspect, audio, on_wait=None):
        return fal_video.generate(self.s.fal_key, model, prompt, image_url, seconds, aspect, audio, on_wait=on_wait)

class Job:
    def __init__(self, store, providers, settings, job, log=print):
        self.db, self.p, self.s, self.job, self.log = store, providers, settings, job, log
        self.pricing = catalog.pricing(); self.u = self.pricing['unidades']
        self.project = self.db.get_one('projects', job['project_id'])
        if not self.project: raise ValueError('Projeto não existe mais.')
        self.base = f"{self.project['user_id']}/{self.project['id']}"
        self.dir = Path(settings.workdir) / str(job['id']); self.dir.mkdir(parents=True, exist_ok=True)
        self._tts_chars = 0; self._tts_billed_blocks = 0

    # ------------------------------------------------------------- utilidades
    def beat(self, progress, msg):
        self.log(f'[{progress:3d}%] {msg}')
        self.db.rpc('job_heartbeat', {'p_job': self.job['id'], 'p_worker': self.s.worker_id, 'p_progress': int(progress), 'p_message': msg})

    def charge(self, provider, model, units, unit, usd, credits):
        return self.db.rpc('job_charge', {'p_job': self.job['id'], 'p_provider': provider, 'p_model': model, 'p_units': units,
                                          'p_unit': unit, 'p_cost_usd': round(usd, 6), 'p_credits': int(credits)})

    def save(self, **values):
        self.project.update(values); self.db.patch('projects', self.project['id'], values)

    def tts_meter(self, provider, voice, chars):
        """Cobra a narração em blocos de mil caracteres, como na estimativa."""
        self._tts_chars += chars
        blocks = math.ceil(self._tts_chars / 1000)
        while self._tts_billed_blocks < blocks:
            self._tts_billed_blocks += 1
            self.charge('azure', voice, 1000, 'caracteres', self.u['tts_mil_caracteres']['usd'], self.u['tts_mil_caracteres']['creditos'])

    def gen_image(self, prompt, refs, path):
        data, mime = self.p.image(prompt, self.project['aspect'], refs)
        im = Image.open(io.BytesIO(data)).convert('RGB'); buf = io.BytesIO(); im.save(buf, 'JPEG', quality=92)
        self.charge('gemini', self.s.gemini_image_model, 1, 'imagem', self.u['imagem']['usd'], self.u['imagem']['creditos'])
        self.db.upload(path, buf.getvalue(), 'image/jpeg')
        return buf.getvalue()

    def user_refs(self):
        """Prints enviados pelo cliente (produto, cardápio, fachada, personagem)."""
        out = []
        for r in (self.project.get('meta') or {}).get('referencias') or []:
            try:
                out.append((self.cache_get(r['path']), r.get('mime') or 'image/jpeg'))
            except Exception:
                pass
        return out[:3]

    def refs_for(self, cena):
        chars = self.project.get('characters') or []
        names = {cena.get('personagem')} if cena.get('personagem') else set()
        chosen = [c for c in chars if c['nome'] in names or c['nome'].lower() in (cena.get('visual_en') or '').lower()] or chars[:1]
        out = []
        for c in chosen[:2]:
            if c.get('imagem'):
                out.append((self.cache_get(c['imagem']), 'image/jpeg'))
        # produto: as fotos do cliente valem em todas as cenas; nos outros, só abrem o vídeo
        if self.project.get('preset') == 'negocio' or cena.get('n') == 1:
            out += self.user_refs()
        return out, chosen

    _cache = None
    def cache_get(self, path):
        self._cache = self._cache or {}
        if path not in self._cache: self._cache[path] = self.db.download(path)
        return self._cache[path]

    # ------------------------------------------------------------- jobs
    def run(self):
        kind = self.job['kind']
        return {'script': self.run_script, 'produce': self.run_produce, 'regen_image': self.run_regen_image,
                'regen_clip': self.run_regen_clip, 'render': self.run_render}[kind]()

    def run_script(self):
        self.beat(5, 'Escrevendo o roteiro')
        doc, usage = self.p.script(prompts.SYSTEM, prompts.script_prompt(self.project), prompts.SCRIPT_SCHEMA)
        units = math.ceil(self.project['duration_s'] / 600)
        self.charge('gemini', self.s.gemini_text_model, usage.get('output_tokens', 0), 'tokens', self.u['roteiro']['usd'] * units, self.u['roteiro']['creditos'] * units)
        script, chars, meta = prompts.normalize_script(self.project, doc)
        self.save(title=script['titulo'][:140], script=script, shots=script['cenas'], characters=chars, meta={**(self.project.get('meta') or {}), **meta})
        self.beat(100, f"Roteiro pronto: {len(script['cenas'])} cenas")
        return {'cenas': len(script['cenas'])}

    def ensure_characters(self):
        chars = self.project.get('characters') or []
        changed = False
        for i, c in enumerate(chars):
            if c.get('imagem'): continue
            self.beat(3, f"Criando o personagem {c['nome']}")
            path = f'{self.base}/personagens/{i + 1}.jpg'
            self.gen_image(prompts.character_sheet_prompt(self.project, c), [], path)
            c['imagem'] = path; changed = True
        if changed: self.save(characters=chars)

    def ensure_images(self, lo=5, hi=55):
        shots = self.project['shots']; todo = [c for c in shots if not c.get('image_path')]
        for k, c in enumerate(todo):
            self.beat(lo + (hi - lo) * k // max(1, len(todo)), f'Imagens: {k + 1} de {len(todo)}')
            refs, chosen = self.refs_for(c)
            path = f"{self.base}/cenas/{c['n']:04d}.jpg"
            self.gen_image(prompts.scene_prompt(self.project, c, chosen), refs, path)
            c['image_path'] = path
            if k % 5 == 4: self.save(shots=shots)
        if todo: self.save(shots=shots)

    def make_clip(self, c):
        eng = self.project.get('engine'); m = self.pricing['motores_video'][eng]
        want = prompts.shot_seconds(self.project) if self.project['tier'] == 'filme' else (self.pricing['tiers']['destaques'].get('clipe_s') or 4)
        secs = clip_duration(eng, want)
        _, chosen = self.refs_for(c)
        url = self.db.signed_url(c['image_path'], 3600)
        data = self.p.video(m['modelo'], prompts.video_prompt(self.project, c, chosen, secs, m['audio']), url, secs, self.project['aspect'], m['audio'])
        self.charge('fal', m['modelo'], secs, 'segundo', m['usd_s'] * secs, m['creditos_s'] * secs)
        path = f"{self.base}/clipes/{c['n']:04d}.mp4"
        self.db.upload(path, data, 'video/mp4'); c['clip_path'] = path

    def ensure_clips(self, lo=55, hi=80):
        if not self.project.get('engine') or self.project['tier'] not in ('destaques', 'filme'): return
        shots = self.project['shots']; todo = [c for c in shots if c.get('animar') and not c.get('clip_path')]
        for k, c in enumerate(todo):
            self.beat(lo + (hi - lo) * k // max(1, len(todo)), f'Clipes de IA: {k + 1} de {len(todo)}')
            self.make_clip(c); self.save(shots=shots)

    def ensure_thumbnail(self):
        meta = self.project.get('meta') or {}
        if self.project.get('thumb_path'): return
        self.beat(81, 'Miniatura')
        refs, chosen = self.refs_for({'personagem': None, 'visual_en': ''})
        raw = self.gen_image(prompts.thumbnail_prompt(self.project, meta, chosen), refs, f'{self.base}/thumb-base.jpg')
        out = compose_thumbnail(raw, meta.get('texto_thumbnail') or '', self.project['aspect'])
        path = f'{self.base}/thumb.jpg'; self.db.upload(path, out, 'image/jpeg'); self.save(thumb_path=path)

    def render(self, lo=82):
        p = self.project; est = catalog.estilos()[p['style']]; tier = catalog.pricing()['tiers'][p['tier']]
        self.beat(lo, 'Baixando imagens e clipes')
        folder = self.dir / 'montagem'; folder.mkdir(exist_ok=True)
        (folder / 'vozes').mkdir(exist_ok=True)
        for key in (p.get('meta') or {}).get('vozes_cache', []):  # narração já paga em renders anteriores
            try: (folder / 'vozes' / f'{key}.wav').write_bytes(self.db.download(f'{self.base}/vozes/{key}.wav'))
            except Exception: pass
        shots = []
        for c in p['shots']:
            media = {}
            if c.get('image_path'):
                f = folder / f"img-{c['n']:04d}.jpg"; f.write_bytes(self.db.download(c['image_path'])); media['image'] = f.name
            if c.get('clip_path') and p['tier'] in ('destaques', 'filme'):
                f = folder / f"clip-{c['n']:04d}.mp4"; f.write_bytes(self.db.download(c['clip_path'])); media['clip'] = f.name
            fx = montagem.estilos.effects_for(c['texto'], c['clima']) if p['tier'] in ('vivo', 'destaques') else []
            prev = shots[-1]['act'] if shots else c['clima']
            shots.append({'n': c['n'], 'act': c['clima'], 'kind': c['tipo'], 'speaker': c.get('personagem'), 'text': c['texto'], 'media': media,
                          'motion': c.get('camera') or 'zoom_in', 'effects': fx, 'transition': 'dissolve' if prev != c['clima'] else 'corte'})
        provider = self.s.tts_provider
        voz.configure(self.s.azure_key, self.s.azure_region, meter=self.tts_meter)
        eng = {'tier': p['tier'], 'format': p['aspect'], 'shots': shots,
               'voice': {'provider': provider, 'voice': p.get('voice') or est['voz_padrao'], 'rate': est['velocidade_voz']},
               'captions': {'mode': est['legenda']['modo'], 'max_words': est['legenda']['max_palavras'], 'upper': est['legenda']['maiusculas']},
               'music': {'mode': 'lofi', 'bpm': 78, 'volume': 0.14 if est['musica'].endswith('baixa') else 0.22, 'seed': zlib.crc32(str(p['id']).encode()) % 1000},
               'sfx': {'mode': 'auto', 'bpm': 78, 'volume': 0.8}}
        self.beat(lo + 3, 'Narração, legendas e montagem')
        out, meta = montagem.render_project(eng, folder, self.s.ffmpeg, out_name='video.mp4', log=lambda m: self.beat(lo + 6, m))
        units = math.ceil(meta['duracao_s'] / 60 * tier['render_fator'])
        self.charge('worker', 'render', units, 'minuto', meta['duracao_s'] / 60 * tier['render_fator'] * self.u['render_minuto']['usd'], units * self.u['render_minuto']['creditos'])
        self.beat(96, 'Enviando o vídeo')
        vpath = f'{self.base}/render/video.mp4'; self.db.upload(vpath, out.read_bytes(), 'video/mp4')
        spath = f'{self.base}/render/legendas.srt'; self.db.upload(spath, (folder / 'legendas.srt').read_bytes(), 'application/x-subrip')
        keys = []
        for w in (folder / 'vozes').glob('*.wav'):
            if w.stem not in (p.get('meta') or {}).get('vozes_cache', []):
                self.db.upload(f'{self.base}/vozes/{w.name}', w.read_bytes(), 'audio/wav')
            keys.append(w.stem)
        size_mb = round(out.stat().st_size / 1e6, 1)
        self.save(render_path=vpath, meta={**(p.get('meta') or {}), 'srt_path': spath, 'vozes_cache': keys,
                                           'render': {'duracao_s': meta['duracao_s'], 'tamanho_mb': size_mb}})
        return {'duracao_s': meta['duracao_s'], 'tamanho_mb': size_mb, 'planos': meta['planos']}

    def run_produce(self):
        if not (self.project.get('shots') or []): raise ValueError('Projeto sem roteiro.')
        self.ensure_characters(); self.ensure_images(); self.ensure_clips(); self.ensure_thumbnail()
        r = self.render(); self.beat(100, 'Vídeo pronto'); return r

    def _shot(self):
        n = int((self.job.get('params') or {}).get('shot') or 0); shots = self.project['shots']
        if not 1 <= n <= len(shots): raise ValueError('Cena inválida.')
        return shots, shots[n - 1]

    def run_regen_image(self):
        shots, c = self._shot(); self.beat(20, f"Nova imagem da cena {c['n']}")
        refs, chosen = self.refs_for(c)
        path = f"{self.base}/cenas/{c['n']:04d}-{int(time.time())}.jpg"
        self.gen_image(prompts.scene_prompt(self.project, c, chosen), refs, path)
        c['image_path'] = path; c['clip_path'] = None if self.project['tier'] == 'filme' else c.get('clip_path')
        self.save(shots=shots); return {'cena': c['n']}

    def run_regen_clip(self):
        shots, c = self._shot(); self.beat(20, f"Novo clipe da cena {c['n']}")
        if not c.get('image_path'): raise ValueError('A cena ainda não tem imagem.')
        self.make_clip(c); c['animar'] = True; self.save(shots=shots); return {'cena': c['n']}

    def run_render(self):
        r = self.render(lo=10); self.beat(100, 'Remontado'); return r

    def cleanup(self):
        shutil.rmtree(self.dir, ignore_errors=True)


def compose_thumbnail(raw: bytes, text: str, aspect: str) -> bytes:
    """Miniatura final: imagem gerada + texto grande com contorno (feito aqui, sem depender da IA escrever certo)."""
    im = Image.open(io.BytesIO(raw)).convert('RGB')
    W, H = (1280, 720) if aspect != '9:16' else (1080, 1920)
    sc = max(W / im.width, H / im.height); im = im.resize((math.ceil(im.width * sc), math.ceil(im.height * sc)), Image.Resampling.LANCZOS)
    x0 = (im.width - W) // 2; y0 = (im.height - H) // 2; im = im.crop((x0, y0, x0 + W, y0 + H))
    text = text.strip().upper()
    if text:
        d = ImageDraw.Draw(im); words = text.split(); lines = [' '.join(words[:2]), ' '.join(words[2:])] if len(words) > 2 else [text]
        size = int(H * (0.16 if aspect != '9:16' else 0.08))
        try: font = ImageFont.truetype(FONT_BOLD, size)
        except OSError: font = ImageFont.load_default(size)
        y = int(H * 0.08) if aspect != '9:16' else int(H * 0.12)
        for i, ln in enumerate([l for l in lines if l]):
            fill = (255, 214, 64) if i == 0 else (255, 255, 255)
            d.text((int(W * 0.05), y), ln, font=font, fill=fill, stroke_width=max(4, size // 12), stroke_fill=(10, 10, 10))
            y += int(size * 1.08)
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=90); return buf.getvalue()
