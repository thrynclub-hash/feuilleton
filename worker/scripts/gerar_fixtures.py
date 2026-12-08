"""Gera tests/fixtures/estimativas.json (paridade TS × Python das estimativas)."""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from feuilleton_worker import pricing, catalog

cases = []
for tier, t in catalog.pricing()['tiers'].items():
    for style in catalog.estilos():
        for e in (t['motores'] or [None]):
            for d in (45, 60, 600):
                inp = {'tier': tier, 'style': style, 'durationS': d}
                if e: inp['engine'] = e
                r = pricing.estimate(tier, d, style, e)
                cases.append({'input': inp, 'credits': r['credits'], 'usd': r['usd']})
out = Path(__file__).resolve().parents[2] / 'tests' / 'fixtures' / 'estimativas.json'
out.write_text(json.dumps(cases, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(cases)} casos → {out}')
