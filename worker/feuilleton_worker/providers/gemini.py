"""Gemini API: roteiro em JSON (texto) e imagens (Nano Banana) com folha do personagem como referência."""
import base64, json
from . import NotConfigured, ProviderError, ContentBlocked, request

BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

def _call(key, model, body, timeout=180):
    if not key: raise NotConfigured('Gemini não configurado (GEMINI_API_KEY).')
    r = request('POST', f'{BASE}/{model}:generateContent', headers={'x-goog-api-key': key, 'content-type': 'application/json'},
                json=body, timeout=timeout)
    if r.status_code in (400, 404): raise ProviderError(f'Gemini recusou o pedido ({r.status_code}): {r.text[:300]}', retryable=False)
    if r.status_code in (401, 403): raise NotConfigured('Chave do Gemini inválida ou sem permissão.')
    if r.status_code >= 300: raise ProviderError(f'Gemini {r.status_code}')
    data = r.json()
    if data.get('promptFeedback', {}).get('blockReason'): raise ContentBlocked('O Gemini bloqueou o pedido por segurança.')
    cands = data.get('candidates') or []
    if not cands: raise ProviderError('Gemini sem resposta.')
    if cands[0].get('finishReason') in ('SAFETY', 'PROHIBITED_CONTENT', 'IMAGE_SAFETY', 'BLOCKLIST'):
        raise ContentBlocked('O Gemini bloqueou o conteúdo por segurança. Ajuste o texto da cena.')
    return data, cands[0].get('content', {}).get('parts', [])

def generate_json(key, model, system, prompt, schema):
    body = {
        'systemInstruction': {'parts': [{'text': system}]},
        'contents': [{'role': 'user', 'parts': [{'text': prompt}]}],
        'generationConfig': {'responseMimeType': 'application/json', 'responseSchema': schema, 'temperature': 0.9},
    }
    data, parts = _call(key, model, body, timeout=300)
    text = ''.join(p.get('text', '') for p in parts if not p.get('thought'))
    try:
        out = json.loads(text)
    except json.JSONDecodeError as e:
        raise ProviderError(f'Roteiro veio em formato inválido: {e}')
    usage = data.get('usageMetadata', {})
    return out, {'input_tokens': usage.get('promptTokenCount', 0), 'output_tokens': usage.get('candidatesTokenCount', 0) + usage.get('thoughtsTokenCount', 0)}

def generate_image(key, model, prompt, aspect='16:9', refs=()):
    """refs: lista de (bytes, mime) usados como referência de personagem/estilo. Devolve (bytes, mime)."""
    parts = [{'inlineData': {'mimeType': m, 'data': base64.b64encode(b).decode()}} for b, m in refs]
    parts.append({'text': prompt})
    body = {'contents': [{'role': 'user', 'parts': parts}],
            'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': aspect, 'imageSize': '1K'}}}
    _, out = _call(key, model, body)
    for p in out:
        d = p.get('inlineData') or p.get('inline_data')
        if d and d.get('data'): return base64.b64decode(d['data']), d.get('mimeType') or d.get('mime_type') or 'image/png'
    raise ProviderError('O Gemini não devolveu imagem.')
