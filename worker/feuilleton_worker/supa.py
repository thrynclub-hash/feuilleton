"""Cliente mínimo do Supabase (PostgREST + Storage) com a chave secreta. Só no worker."""
import httpx
from .providers import request, ProviderError, NotConfigured

class Supa:
    def __init__(self, url, key):
        if not url or not key: raise NotConfigured('Supabase não configurado no worker (SUPABASE_URL e SUPABASE_SECRET_KEY).')
        self.url = url; self.h = {'apikey': key, 'Authorization': f'Bearer {key}'}

    def _ok(self, r: httpx.Response, what):
        if r.status_code >= 300: raise ProviderError(f'Supabase {what}: {r.status_code} {r.text[:300]}')
        return r

    def rpc(self, fn, args):
        r = request('POST', f'{self.url}/rest/v1/rpc/{fn}', headers={**self.h, 'content-type': 'application/json'}, json=args, timeout=30)
        if r.status_code >= 300:
            msg = r.json().get('message', '') if r.headers.get('content-type', '').startswith('application/json') else r.text
            raise ProviderError(f'rpc {fn}: {msg[:300]}', retryable=False) if r.status_code == 400 else ProviderError(f'rpc {fn}: {r.status_code}')
        return r.json() if r.content else None

    def get_one(self, table, id_):
        r = self._ok(request('GET', f'{self.url}/rest/v1/{table}', headers=self.h, params={'id': f'eq.{id_}', 'select': '*'}, timeout=30), f'ler {table}')
        rows = r.json(); return rows[0] if rows else None

    def patch(self, table, id_, values):
        self._ok(request('PATCH', f'{self.url}/rest/v1/{table}', params={'id': f'eq.{id_}'},
                         headers={**self.h, 'content-type': 'application/json', 'Prefer': 'return=minimal'}, json=values, timeout=30), f'atualizar {table}')

    def upload(self, path, data: bytes, mime):
        self._ok(request('POST', f'{self.url}/storage/v1/object/media/{path}', headers={**self.h, 'content-type': mime, 'x-upsert': 'true',
                         'cache-control': '3600'}, content=data, timeout=600), 'upload')
        return path

    def download(self, path) -> bytes:
        return self._ok(request('GET', f'{self.url}/storage/v1/object/media/{path}', headers=self.h, timeout=300), 'download').content

    def signed_url(self, path, seconds=3600):
        r = self._ok(request('POST', f'{self.url}/storage/v1/object/sign/media/{path}', headers={**self.h, 'content-type': 'application/json'},
                             json={'expiresIn': seconds}, timeout=30), 'link')
        u = r.json().get('signedURL') or r.json().get('signedUrl')
        return f'{self.url}/storage/v1{u}' if u.startswith('/') else u
