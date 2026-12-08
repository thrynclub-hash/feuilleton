"""Fornecedores pagos pela plataforma (chaves só no servidor). Cada chamada devolve o uso real para cobrança."""
import time
import httpx

class NotConfigured(RuntimeError):
    """Chave do fornecedor ausente: o job falha sem tentar de novo e devolve os créditos."""

class ProviderError(RuntimeError):
    def __init__(self, msg, retryable=True):
        super().__init__(msg); self.retryable = retryable

class ContentBlocked(ProviderError):
    def __init__(self, msg):
        super().__init__(msg, retryable=False)

RETRY_STATUS = {408, 409, 425, 429, 500, 502, 503, 504}

def request(method, url, *, tries=4, timeout=120.0, **kw) -> httpx.Response:
    """HTTP com novas tentativas e espera crescente em erros temporários."""
    last = None
    for attempt in range(tries):
        try:
            r = httpx.request(method, url, timeout=timeout, **kw)
            if r.status_code in RETRY_STATUS and attempt + 1 < tries:
                wait = float(r.headers.get('retry-after') or 0) or 2 * (2 ** attempt)
                time.sleep(min(wait, 60)); continue
            return r
        except (httpx.TimeoutException, httpx.TransportError) as e:
            last = e; time.sleep(2 * (2 ** attempt))
    raise ProviderError(f'Falha de rede: {type(last).__name__}')
