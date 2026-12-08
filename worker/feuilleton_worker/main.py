"""Loop do worker: pega um job da fila (claim_job), executa e encerra (job_finish). Pode rodar várias réplicas."""
import signal, sys, time, traceback
from . import config
from .supa import Supa
from .pipeline import Job, Providers
from .providers import NotConfigured, ProviderError

_stop = False

def _handle(sig, frm):
    global _stop
    _stop = True

def finish(db, job, status, error=None, result=None, retry=False):
    db.rpc('job_finish', {'p_job': job['id'], 'p_status': status, 'p_error': error, 'p_result': result, 'p_retry': retry})

def run_one(db, s, providers, job):
    j = None
    try:
        j = Job(db, providers, s, job)
        result = j.run()
        finish(db, job, 'done', result=result)
    except NotConfigured as e:
        finish(db, job, 'failed', error=f'Serviço não configurado: {e}', retry=False)
    except ProviderError as e:
        msg = str(e)
        retry = getattr(e, 'retryable', True) and 'limite_do_job' not in msg and 'job_inativo' not in msg
        finish(db, job, 'failed', error=msg[:900], retry=retry)
    except Exception as e:  # erro inesperado: tenta de novo (até max_attempts) e registra
        traceback.print_exc()
        finish(db, job, 'failed', error=f'{type(e).__name__}: {str(e)[:800]}', retry=True)
    finally:
        if j: j.cleanup()

def main():
    s = config.load()
    db = Supa(s.supabase_url, s.supabase_key)
    providers = Providers(s)
    signal.signal(signal.SIGTERM, _handle); signal.signal(signal.SIGINT, _handle)
    print(f'Feuilleton worker {s.worker_id} pronto. Serviços: gemini={bool(s.gemini_key)} azure={bool(s.azure_key)} fal={bool(s.fal_key)}', flush=True)
    idle = s.poll_s
    while not _stop:
        try:
            jobs = db.rpc('claim_job', {'p_worker': s.worker_id}) or []
        except Exception as e:
            print(f'Fila indisponível: {e}', file=sys.stderr, flush=True); time.sleep(10); continue
        if not jobs:
            time.sleep(idle); idle = min(15, idle * 1.3); continue
        idle = s.poll_s
        job = jobs[0]; print(f"job {job['id']} {job['kind']}", flush=True)
        run_one(db, s, providers, job)

if __name__ == '__main__':
    main()
