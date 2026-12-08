"""Azure Speech (oficial) via REST: SSML → WAV 24 kHz mono. Mesmas vozes neurais do Edge, com contrato e SLA."""
from xml.sax.saxutils import escape
from . import NotConfigured, ProviderError, request

def synthesize(key, region, text, voice='pt-BR-AntonioNeural', rate='-6%') -> bytes:
    if not key or not region: raise NotConfigured('Azure Speech não configurado (AZURE_SPEECH_KEY e AZURE_SPEECH_REGION).')
    ssml = (f"<speak version='1.0' xml:lang='pt-BR'><voice name='{escape(voice)}'>"
            f"<prosody rate='{escape(rate)}'>{escape(text)}</prosody></voice></speak>")
    r = request('POST', f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', timeout=90,
                headers={'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
                         'X-Microsoft-OutputFormat': 'riff-24khz-16bit-mono-pcm', 'User-Agent': 'feuilleton-worker'},
                content=ssml.encode('utf-8'))
    if r.status_code in (401, 403): raise NotConfigured('Chave do Azure Speech inválida.')
    if r.status_code >= 300 or len(r.content) < 200: raise ProviderError(f'Azure Speech {r.status_code}')
    return r.content
