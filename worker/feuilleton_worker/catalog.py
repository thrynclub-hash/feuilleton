"""Lê /config (a mesma fonte que o app Next.js usa)."""
import json, os
from functools import lru_cache
from pathlib import Path

def config_dir() -> Path:
    env = os.environ.get('FEUILLETON_CONFIG_DIR')
    if env: return Path(env)
    here = Path(__file__).resolve()
    for p in (here.parents[2] / 'config', here.parents[1] / 'config', Path('/app/config')):
        if (p / 'pricing.json').is_file(): return p
    raise FileNotFoundError('Pasta config/ não encontrada (defina FEUILLETON_CONFIG_DIR).')

@lru_cache(maxsize=None)
def load(name: str) -> dict:
    return json.loads((config_dir() / f'{name}.json').read_text(encoding='utf-8'))

def pricing(): return load('pricing')
def estilos(): return load('styles')['estilos']
def climas(): return load('styles')['climas']
def presets(): return load('presets')['presets']
