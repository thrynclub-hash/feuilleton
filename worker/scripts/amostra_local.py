"""Amostra de ponta a ponta SEM serviços pagos: roteiro fixo, imagens de teste (brand/arte-original), clipes simulados,
voz local (piper, se instalado) e o MESMO pipeline/motor do worker de produção. Gera amostra/feuilleton-amostra.mp4.
Uso:  python -m scripts.amostra_local  (na pasta worker/)"""
import json, math, os, shutil, sys, time
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parents[1]; sys.path.insert(0, str(HERE))
from feuilleton_worker import pricing  # noqa: E402
from feuilleton_worker.pipeline import Job  # noqa: E402
from feuilleton_worker.fakes import FakeStore, FakeProviders  # noqa: E402
from feuilleton_worker.engine import voz  # noqa: E402

ROOT = HERE.parent
TIER = os.environ.get('AMOSTRA_TIER', 'destaques')
DOC = {
    'titulo': 'O segredo do ônibus das 6:40', 'gancho': 'Seis e quarenta. O ônibus lotado de novo, e você confere o celular escondido.',
    'personagens': [{'nome': 'Rafa', 'papel': 'protagonista', 'descricao_visual_en': 'Brazilian man, about 28, short dark curly hair, light stubble, dark green cap, heather-gray hoodie'}],
    'cenas': [
        {'ato': 'dor', 'tipo': 'narracao', 'texto': 'Seis e quarenta. O ônibus lotado de novo, e você confere o celular escondido.', 'visual_en': 'crowded city bus at dawn'},
        {'ato': 'dor', 'tipo': 'narracao', 'texto': 'Ninguém ali sabe o que aquela notificação de Pix significa.', 'visual_en': 'phone glow on a tired face'},
        {'ato': 'correria', 'tipo': 'narracao', 'texto': 'Há oito meses, de madrugada, você começou um plano que ninguém levou a sério.', 'visual_en': 'late night kitchen with laptop'},
        {'ato': 'virada', 'tipo': 'narracao', 'texto': 'Até que o primeiro cliente pagou. Depois o segundo. Depois o décimo.', 'visual_en': 'sunrise light, he smiles at the laptop'},
        {'ato': 'recompensa', 'tipo': 'narracao', 'texto': 'A melhor liberdade é aquela que só você sabe que existe. E você, contaria?', 'visual_en': 'golden hour rooftop over the city'},
    ],
    'cta_final': 'E você, contaria?', 'titulos': ['O segredo do ônibus das 6:40', 'Ninguém sabia o que ele fazia no celular'],
    'descricao': 'Uma história de virada em 4 atos.', 'tags': ['virada', 'história'], 'texto_thumbnail': 'NINGUÉM SABIA', 'thumbnail_en': 'man smiling at phone',
}

def main():
    out_dir = ROOT / 'amostra'; work = Path('/tmp/feuilleton-amostra'); shutil.rmtree(work, ignore_errors=True)
    imgs = [ROOT / 'public' / 'demo' / 'personagem.jpg'] + sorted((ROOT / 'brand' / 'arte-original').glob('lofi-cena-*.jpg'))
    project = {'id': '00000000-0000-4000-8000-000000000001', 'user_id': '00000000-0000-4000-8000-0000000000aa', 'title': 'Amostra', 'topic': 'Atendente com negócio secreto',
               'preset': 'virada_de_vida', 'style': 'lofi_webcomic', 'tier': TIER, 'engine': 'veo31_lite_mudo' if TIER == 'destaques' else None,
               'aspect': os.environ.get('AMOSTRA_ASPECT', '16:9'), 'duration_s': 25, 'voice': 'pt-BR-AntonioNeural', 'script': None, 'characters': [], 'shots': [], 'meta': {},
               'thumb_path': None, 'render_path': None}
    provider = 'piper' if voz.piper_available() else 'tom'
    s = SimpleNamespace(worker_id='amostra', workdir=str(work / 'tmp'), ffmpeg=shutil.which('ffmpeg') or 'ffmpeg', tts_provider=provider,
                        azure_key='', azure_region='', gemini_text_model='fake-text', gemini_image_model='fake-image')
    fakes = FakeProviders(DOC, imgs, s.ffmpeg)
    t0 = time.time(); total_charges = []
    for kind in ('script', 'produce'):
        from feuilleton_worker.job_cost import job_max_credits
        job = {'id': f'job-{kind}', 'project_id': project['id'], 'kind': kind, 'params': {}, 'max_credits': job_max_credits(kind, project)}
        store = FakeStore(work / 'storage', project, job)
        j = Job(store, fakes, s, job, log=lambda m: print(m, flush=True))
        r = j.run(); project = store.projects[project['id']]; total_charges += store.charges
        print(f'{kind}: ok {r} · cobrado {store.job["used_credits"]} de {job["max_credits"]} reservados')
    out_dir.mkdir(exist_ok=True)
    shutil.copy(work / 'storage' / project['render_path'], out_dir / 'feuilleton-amostra.mp4')
    shutil.copy(work / 'storage' / project['thumb_path'], out_dir / 'feuilleton-amostra-thumb.jpg')
    shutil.copy(work / 'storage' / project['meta']['srt_path'], out_dir / 'feuilleton-amostra.srt')
    est = pricing.estimate(project['tier'], project['duration_s'], project['style'], project['engine'], 1)
    used = sum(c['p_credits'] for c in total_charges)
    rep = {'estilo': project['tier'], 'voz_local': provider, 'cenas': len(project['shots']), 'clipes': sum(1 for c in project['shots'] if c.get('clip_path')),
           'creditos_estimados': est['credits'], 'creditos_cobrados': used, 'render': project['meta']['render'], 'tempo_s': round(time.time() - t0, 1),
           'cobrancas': [{k: c[k] for k in ('p_provider', 'p_unit', 'p_units', 'p_credits')} for c in total_charges]}
    (out_dir / 'amostra.json').write_text(json.dumps(rep, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({k: v for k, v in rep.items() if k != 'cobrancas'}, ensure_ascii=False))

if __name__ == '__main__':
    main()
