"""Testes do worker (unittest, sem rede e sem serviços pagos)."""
import json, math, shutil, tempfile, unittest
from pathlib import Path
from types import SimpleNamespace

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
from feuilleton_worker import pricing, prompts, catalog
from feuilleton_worker.job_cost import job_max_credits
from feuilleton_worker.fakes import FakeStore, FakeProviders
from feuilleton_worker.pipeline import Job, compose_thumbnail
from feuilleton_worker.providers import ProviderError, fal_video
from feuilleton_worker.engine import montagem, sfx

DOC = json.loads((Path(__file__).parent / 'roteiro_teste.json').read_text(encoding='utf-8'))

class Paridade(unittest.TestCase):
    def test_estimativas_iguais_ao_app(self):
        cases = json.loads((ROOT / 'tests' / 'fixtures' / 'estimativas.json').read_text(encoding='utf-8'))
        self.assertGreater(len(cases), 100)
        for c in cases:
            i = c['input']; e = pricing.estimate(i['tier'], i['durationS'], i['style'], i.get('engine'), i.get('characters', 1))
            self.assertEqual(e['credits'], c['credits'], i)

    def test_margem_minima_em_toda_unidade(self):
        P = catalog.pricing(); p = pricing.min_credit_price_brl()
        for u in list(P['unidades'].values()) + [{'usd': m['usd_s'], 'creditos': m['creditos_s']} for m in P['motores_video'].values()]:
            self.assertGreaterEqual(u['creditos'] * p / (u['usd'] * P['usd_brl']), P['margem_minima'])

class Prompts(unittest.TestCase):
    proj = {'id': 'p', 'title': 'T', 'topic': 'Virgem ganhou na loteria', 'preset': 'caderno_signos', 'style': 'ilustrado_quente',
            'tier': 'narrado', 'engine': None, 'aspect': '16:9', 'duration_s': 480}

    def test_prompt_do_roteiro_tem_atos_e_contagem(self):
        txt = prompts.script_prompt(self.proj)
        self.assertIn(f'EXATAMENTE {prompts.scene_count(self.proj)} cenas', txt)
        for a in catalog.presets()['caderno_signos']['atos']: self.assertIn(f'"{a["id"]}"', txt)

    def test_normaliza_roteiro(self):
        doc = {'personagens': [{'nome': 'Vera', 'papel': 'virginiana', 'descricao_visual_en': 'woman'}] * 5,
               'cenas': [{'ato': 'xx', 'tipo': 'fala', 'personagem': 'Ninguém', 'texto': 'oi', 'visual_en': 'room'}] * 500}
        script, chars, meta = prompts.normalize_script(self.proj, doc)
        self.assertLessEqual(len(chars), catalog.pricing()['limites']['max_personagens'])
        self.assertLessEqual(len(script['cenas']), math.ceil(prompts.scene_count(self.proj) * 1.08))
        self.assertTrue(all(c['ato'] == 'gancho' and c['tipo'] == 'narracao' for c in script['cenas']))

    def test_estilo_e_clima_no_prompt_de_imagem(self):
        cena = {'clima': 'dor', 'visual_en': 'bus', 'texto': 'x', 'tipo': 'narracao'}
        p = prompts.scene_prompt(self.proj, cena, [])
        self.assertIn(catalog.estilos()['ilustrado_quente']['prompt_estilo'][:40], p)
        self.assertIn(catalog.climas()['dor']['luz'], p)
        self.assertIn('no text', p.lower())

    def test_destaques_marca_clipes(self):
        p = dict(self.proj, tier='destaques', engine='veo31_lite_mudo', style='lofi_webcomic', duration_s=600)
        cenas = [{'ato': 'a' if i < 50 else 'b', 'animar': False} for i in range(134)]
        prompts.mark_animated(p, cenas)
        e = pricing.estimate('destaques', 600, 'lofi_webcomic', 'veo31_lite_mudo')
        self.assertLessEqual(sum(c['animar'] for c in cenas), e['clips'])
        self.assertTrue(cenas[0]['animar'] and cenas[50]['animar'] and cenas[-1]['animar'])

class Fornecedores(unittest.TestCase):
    def test_parametros_fal(self):
        a = fal_video.build_input('fal-ai/veo3.1/fast/image-to-video', 'p', 'u', 6, '16:9', True)
        self.assertEqual(a['duration'], '6s'); self.assertTrue(a['generate_audio'])
        b = fal_video.build_input('bytedance/seedance-2.5/image-to-video', 'p', 'u', 5, '9:16', True)
        self.assertEqual(b['duration'], '5'); self.assertEqual(b['resolution'], '720p')

    def test_legenda_caixa_maiusculas(self):
        d = Path(tempfile.mkdtemp())
        words = [{'word': w, 'start': i * 0.4, 'end': i * 0.4 + 0.35} for i, w in enumerate('você ganhou dinheiro e pagou o boleto'.split())]
        groups = montagem.caption_groups(words, 4, 40)
        montagem.write_kinetic_ass(groups, d / 'a.ass', 1280, 720, '16:9', 'caixa', True)
        txt = (d / 'a.ass').read_text()
        self.assertIn('Style: C,', txt); self.assertIn('DINHEIRO', txt); self.assertIn(',C,,', txt)
        shutil.rmtree(d)

class MontagemMusical(unittest.TestCase):
    def test_grade_de_corte_cai_no_bpm(self):
        self.assertAlmostEqual(montagem.beat_grid('16:9'), 60 / 78)
        self.assertAlmostEqual(montagem.beat_grid('9:16'), 30 / 78)
        self.assertAlmostEqual(montagem.beat_grid('9:16', 120), 0.25)

    def test_snap_respeita_a_fala(self):
        grid = montagem.beat_grid('9:16')
        # fala longa não pode ser encolhida abaixo da voz + respiro
        d = montagem.snap_dur(3.3, 3.2, 0.14, grid)
        self.assertGreaterEqual(d, 3.2 + 0.14 * 0.6)

    def test_cue_sheet_ordenado_e_dentro_do_video(self):
        shots = [
            {'start': 0.0, 'act': 'dor'},
            {'start': 2.5, 'act': 'dor'},
            {'start': 5.0, 'act': 'virada'},
            {'start': 8.0, 'act': 'recompensa'},
        ]
        words = [{'word': 'dinheiro', 'start': 7.9}, {'word': 'cliente', 'start': 8.6}]
        cues = sfx.cue_sheet(shots, words, 10.0)
        self.assertTrue(cues)
        self.assertEqual(cues, sorted(cues, key=lambda c: c[0]))
        self.assertTrue(all(0 <= t <= 10.0 for t, _, _ in cues))
        self.assertIn('impact', {n for _, n, _ in cues})
        self.assertIn('riser', {n for _, n, _ in cues})

    def test_efeitos_deterministicos_e_sem_clipe(self):
        shots = [{'start': 0.0, 'act': 'dor'}, {'start': 2.0, 'act': 'virada'}]
        a = sfx.build(shots, [], 3.0)
        b = sfx.build(shots, [], 3.0)
        self.assertEqual(len(a), 3 * sfx.SR + 1)
        self.assertLessEqual(float(np.abs(a).max()), 1.0)
        self.assertTrue(np.array_equal(a, b))

class Pipeline(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.s = SimpleNamespace(worker_id='t', workdir=str(self.tmp / 'w'), ffmpeg=shutil.which('ffmpeg') or 'ffmpeg', tts_provider='tom',
                                 azure_key='', azure_region='', gemini_text_model='t', gemini_image_model='i')
        self.imgs = sorted((ROOT / 'public' / 'demo').glob('cena-*.jpg'))
        self.proj = {'id': 'p1', 'user_id': 'u1', 'title': 'T', 'topic': 'x', 'preset': 'virada_de_vida', 'style': 'lofi_webcomic',
                     'tier': 'destaques', 'engine': 'veo31_lite_mudo', 'aspect': '16:9', 'duration_s': 14, 'voice': 'pt-BR-AntonioNeural',
                     'script': None, 'characters': [], 'shots': [], 'meta': {}, 'thumb_path': None, 'render_path': None}

    def tearDown(self): shutil.rmtree(self.tmp, ignore_errors=True)

    def run_job(self, kind, proj, max_credits=None):
        job = {'id': kind, 'project_id': proj['id'], 'kind': kind, 'params': {}, 'max_credits': max_credits or job_max_credits(kind, proj)}
        store = FakeStore(self.tmp / 's', proj, job)
        Job(store, FakeProviders(DOC, self.imgs, self.s.ffmpeg), self.s, job, log=lambda m: None).run()
        return store

    def test_roteiro_e_producao_dentro_do_teto(self):
        st = self.run_job('script', self.proj); p = st.projects['p1']
        self.assertEqual(len(p['shots']), 3); self.assertEqual(p['shots'][0]['clima'], 'dor')
        st2 = self.run_job('produce', p); p2 = st2.projects['p1']
        self.assertTrue((self.tmp / 's' / p2['render_path']).stat().st_size > 10000)
        self.assertTrue(p2['thumb_path'] and p2['meta']['srt_path'])
        self.assertLessEqual(st2.job['used_credits'], st2.job['max_credits'])
        self.assertTrue(all(c['image_path'] for c in p2['shots']))
        # retomada: rodar de novo não gera imagens já pagas
        st3 = self.run_job('produce', p2)
        self.assertFalse([c for c in st3.charges if c['p_unit'] == 'imagem'])

    def test_teto_estourado_interrompe(self):
        st = self.run_job('script', self.proj); p = st.projects['p1']
        with self.assertRaises(ProviderError):
            self.run_job('produce', p, max_credits=20)

    def test_miniatura_tem_tamanho_certo(self):
        from PIL import Image; import io
        out = compose_thumbnail(self.imgs[0].read_bytes(), 'NINGUÉM SABIA', '16:9')
        self.assertEqual(Image.open(io.BytesIO(out)).size, (1280, 720))

if __name__ == '__main__':
    unittest.main()
