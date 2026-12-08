"""Banco/Storage e fornecedores FALSOS, para testes e para a amostra local (nenhuma chamada paga, nenhuma rede)."""
import copy, io, json, subprocess, uuid
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import url2pathname
from PIL import Image

class FakeStore:
    def __init__(self, root, project, job):
        self.root = Path(root); self.root.mkdir(parents=True, exist_ok=True)
        self.projects = {project['id']: copy.deepcopy(project)}; self.job = dict(job, used_credits=0, status='running')
        self.charges = []; self.beats = []; self.finished = None

    def rpc(self, fn, a):
        if fn == 'job_heartbeat': self.beats.append((a['p_progress'], a['p_message'])); return True
        if fn == 'job_charge':
            from .providers import ProviderError
            if self.job['used_credits'] + a['p_credits'] > self.job['max_credits']: raise ProviderError('rpc job_charge: limite_do_job', retryable=False)
            self.job['used_credits'] += a['p_credits']; self.charges.append(a); return self.job['max_credits'] - self.job['used_credits']
        if fn == 'job_finish': self.finished = a; return a
        raise KeyError(fn)

    def get_one(self, table, id_): return copy.deepcopy(self.projects.get(id_))
    def patch(self, table, id_, values): self.projects[id_].update(copy.deepcopy(values))
    def upload(self, path, data, mime):
        f = self.root / path; f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(data); return path
    def download(self, path): return (self.root / path).read_bytes()
    def signed_url(self, path, seconds=3600): return (self.root / path).as_uri()

class FakeProviders:
    """Roteiro fixo, imagens de uma pasta (em ciclo) e clipes feitos com zoom do FFmpeg a partir da imagem."""
    def __init__(self, doc, images, ff='ffmpeg'):
        self.doc, self.images, self.ff, self.i = doc, [Path(p) for p in images], ff, 0
    def script(self, system, prompt, schema):
        assert 'cenas' in prompt and schema['type'] == 'OBJECT'
        return copy.deepcopy(self.doc), {'input_tokens': 1200, 'output_tokens': 3000}
    def image(self, prompt, aspect, refs):
        assert 'no text' in prompt.lower() or 'no letters' in prompt.lower()
        p = self.images[self.i % len(self.images)]; self.i += 1
        im = Image.open(p).convert('RGB'); buf = io.BytesIO(); im.save(buf, 'PNG'); return buf.getvalue(), 'image/png'
    def video(self, model, prompt, image_url, seconds, aspect, audio, on_wait=None):
        src = Path(url2pathname(urlparse(image_url).path)); out = src.with_suffix(f'.{uuid.uuid4().hex[:6]}.mp4')
        w, h = (1280, 720) if aspect != '9:16' else (720, 1280)
        vf = f"scale={w*2}:{h*2}:force_original_aspect_ratio=increase,crop={w*2}:{h*2},zoompan=z='min(zoom+0.0025,1.25)':d={int(seconds*25)}:s={w}x{h}:fps=25"
        subprocess.run([self.ff, '-y', '-v', 'error', '-loop', '1', '-i', str(src), '-vf', vf, '-t', str(seconds), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(out)], check=True)
        data = out.read_bytes(); out.unlink(); return data
