"""Variáveis de ambiente do worker. Nenhum segredo fica no código."""
import os, socket
from dataclasses import dataclass

def _v(name, default=''):
    return (os.environ.get(name) or default).strip()

@dataclass(frozen=True)
class Settings:
    supabase_url: str
    supabase_key: str
    gemini_key: str
    gemini_text_model: str
    gemini_image_model: str
    azure_key: str
    azure_region: str
    fal_key: str
    worker_id: str
    poll_s: float
    workdir: str
    ffmpeg: str
    tts_provider: str  # 'azure' em produção; 'piper' ou 'tom' só para teste local

def load() -> Settings:
    return Settings(
        supabase_url=_v('SUPABASE_URL', _v('NEXT_PUBLIC_SUPABASE_URL')).rstrip('/'),
        supabase_key=_v('SUPABASE_SECRET_KEY', _v('SUPABASE_SERVICE_ROLE_KEY')),
        gemini_key=_v('GEMINI_API_KEY'),
        gemini_text_model=_v('GEMINI_TEXT_MODEL', 'gemini-3.8-flash'),
        gemini_image_model=_v('GEMINI_IMAGE_MODEL', 'gemini-nano-banana-2.1'),
        azure_key=_v('AZURE_SPEECH_KEY'),
        azure_region=_v('AZURE_SPEECH_REGION', 'brazilsouth'),
        fal_key=_v('FAL_KEY'),
        worker_id=_v('WORKER_ID', f'worker-{socket.gethostname()}'),
        poll_s=float(_v('WORKER_POLL_SECONDS', '3')),
        workdir=_v('WORKER_TMP', '/tmp/feuilleton'),
        ffmpeg=_v('FFMPEG_BIN', 'ffmpeg'),
        tts_provider=_v('TTS_PROVIDER', 'azure'),
    )
