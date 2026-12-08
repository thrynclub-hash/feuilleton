"""fal.ai (fila): Veo 3.1 (Lite/Fast/padrão) e Seedance 2.5 (Flash/padrão), imagem → vídeo."""
import time
from . import NotConfigured, ProviderError, ContentBlocked, request

QUEUE = 'https://queue.fal.run'

def build_input(model, prompt, image_url, seconds, aspect, audio):
    if model.startswith('bytedance/seedance'):
        return {'prompt': prompt, 'image_url': image_url, 'duration': str(int(seconds)), 'resolution': '720p',
                'aspect_ratio': 'auto', 'generate_audio': bool(audio), 'output_format': 'mp4'}
    return {'prompt': prompt, 'image_url': image_url, 'duration': f'{int(seconds)}s', 'resolution': '720p',
            'aspect_ratio': aspect if aspect in ('16:9', '9:16') else 'auto', 'generate_audio': bool(audio), 'auto_fix': True}

def generate(key, model, prompt, image_url, seconds, aspect='16:9', audio=True, timeout_s=900, on_wait=None) -> bytes:
    if not key: raise NotConfigured('fal.ai não configurado (FAL_KEY).')
    h = {'Authorization': f'Key {key}', 'content-type': 'application/json'}
    r = request('POST', f'{QUEUE}/{model}', headers=h, json=build_input(model, prompt, image_url, seconds, aspect, audio), timeout=60)
    if r.status_code in (401, 403): raise NotConfigured('Chave do fal.ai inválida ou sem saldo.')
    if r.status_code == 422: raise ProviderError(f'fal.ai recusou os parâmetros: {r.text[:300]}', retryable=False)
    if r.status_code >= 300: raise ProviderError(f'fal.ai {r.status_code}')
    sub = r.json(); status_url = sub['status_url']; response_url = sub['response_url']
    t0 = time.time(); delay = 4
    while True:
        s = request('GET', status_url, headers=h, timeout=30)
        st = (s.json() or {}).get('status') if s.status_code < 300 else None
        if st == 'COMPLETED': break
        if time.time() - t0 > timeout_s: raise ProviderError('fal.ai demorou demais para gerar o clipe.')
        if on_wait: on_wait(time.time() - t0)
        time.sleep(delay); delay = min(15, delay + 2)
    res = request('GET', response_url, headers=h, timeout=60)
    if res.status_code == 422 or 'content' in res.text[:400].lower() and res.status_code >= 400:
        raise ContentBlocked('O motor de vídeo bloqueou a cena por segurança.')
    if res.status_code >= 300: raise ProviderError(f'fal.ai resultado {res.status_code}')
    url = ((res.json() or {}).get('video') or {}).get('url')
    if not url: raise ProviderError('fal.ai não devolveu o vídeo.')
    v = request('GET', url, timeout=300)
    if v.status_code >= 300 or len(v.content) < 1000: raise ProviderError('Falha ao baixar o clipe gerado.')
    return v.content
