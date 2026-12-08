"""Narração do worker. Produção: Azure Speech oficial (pt-BR-AntonioNeural). Teste local: piper (offline) ou 'tom' (silêncio
com a duração da fala, para testes sem modelo). Cada fala fica em cache por (fornecedor, voz, velocidade, texto)."""
import hashlib, json, os, subprocess, wave
from pathlib import Path

PROVIDERS = ('azure', 'piper', 'tom')
PIPER_DIR = Path(os.environ.get('PIPER_DIR', '/app/vozes/piper'))
_CFG = {'azure_key': '', 'azure_region': '', 'meter': None}

class VoiceUnavailable(RuntimeError):
    pass

def configure(azure_key='', azure_region='', meter=None):
    """meter(provider, voice, chars) é chamado a cada síntese REAL (não em cache) para cobrar o uso."""
    _CFG.update(azure_key=azure_key, azure_region=azure_region, meter=meter)

def piper_available(voice='pt_BR-faber-medium'):
    try:
        import piper_tts  # noqa: F401
    except Exception:
        return False
    return (PIPER_DIR / f'{voice}.onnx').is_file()

def best_free_provider():
    return ('piper', 'pt_BR-faber-medium') if piper_available() else ('tom', 'silencio')

def _key(provider, voice, rate, text):
    return hashlib.sha256(json.dumps([provider, voice, rate, text], ensure_ascii=False).encode()).hexdigest()[:24]

def _norm_wav(ff, src, dst):
    p = subprocess.run([ff, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(src), '-ac', '1', '-ar', '24000', str(dst)], capture_output=True, timeout=120)
    if p.returncode: raise RuntimeError('Falha ao converter a voz.')

def synthesize(text, cache_dir, ff, provider='azure', voice=None, rate='-6%', espeak_fn=None):
    """Retorna (wav, palavras_com_tempo|None, provider, voice). Sem tempos por palavra, o motor alinha pela duração."""
    cache_dir = Path(cache_dir); cache_dir.mkdir(parents=True, exist_ok=True)
    if provider not in PROVIDERS: raise VoiceUnavailable(f'Fornecedor de voz inválido: {provider}')
    voice = voice or {'azure': 'pt-BR-AntonioNeural', 'piper': 'pt_BR-faber-medium', 'tom': 'silencio'}[provider]
    k = _key(provider, voice, rate, text); wav = cache_dir / f'{k}.wav'
    if wav.is_file(): return wav, None, provider, voice
    if provider == 'azure':
        from ..providers import azure_tts
        raw = cache_dir / f'{k}.raw.wav'
        raw.write_bytes(azure_tts.synthesize(_CFG['azure_key'], _CFG['azure_region'], text, voice, rate))
        if _CFG['meter']: _CFG['meter']('azure', voice, len(text))
        _norm_wav(ff, raw, wav); raw.unlink(missing_ok=True)
    elif provider == 'piper':
        if not piper_available(voice if voice.startswith('pt_BR') else 'pt_BR-faber-medium'): raise VoiceUnavailable('Piper ou o modelo de voz não está instalado.')
        from piper_tts import PiperVoice
        v = voice if voice.startswith('pt_BR') else 'pt_BR-faber-medium'
        pv = PiperVoice.load(str(PIPER_DIR / f'{v}.onnx'))
        with wave.open(str(wav), 'wb') as wf: pv.synthesize_wav(text, wf)
    else:
        secs = max(0.8, len(text.split()) * 0.36)
        with wave.open(str(wav), 'wb') as wf:
            wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(24000); wf.writeframes(b'\x00\x00' * int(24000 * secs))
    return wav, None, provider, voice
