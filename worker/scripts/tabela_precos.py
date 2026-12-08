"""Imprime a tabela de créditos e custos (Markdown) usada no LEIA-ME e em docs/PRECOS.md."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from feuilleton_worker import pricing, catalog

P = catalog.pricing(); pmin = pricing.min_credit_price_brl()
pmax = max(p['preco_brl'] / p['creditos'] for p in P['pacotes'] + P['planos'])
brl = lambda v: ('R$ {:,.2f}'.format(v)).replace(',', 'X').replace('.', ',').replace('X', '.')
num = lambda v: '{:,}'.format(v).replace(',', '.')

def tabela(style):
    rows = [('narrado', None), ('vivo', None), ('destaques', 'veo31_lite_mudo')] + [('filme', e) for e in P['tiers']['filme']['motores']]
    out = ['| Estilo | Motor | 1 min: créditos | 1 min: custo real | 1 min: cliente paga | 10 min: créditos | 10 min: custo real | 10 min: cliente paga | Margem |',
           '|---|---|---|---|---|---|---|---|---|']
    for t, e in rows:
        a = pricing.estimate(t, 60, style, e); b = pricing.estimate(t, 600, style, e)
        motor = P['motores_video'][e]['label'] if e else '—'
        out.append(f"| {P['tiers'][t]['label']} | {motor} | {num(a['credits'])} | {brl(a['brl_cost'])} | {brl(a['credits']*pmin)}–{brl(a['credits']*pmax)} "
                   f"| {num(b['credits'])} | {brl(b['brl_cost'])} | {brl(b['credits']*pmin)}–{brl(b['credits']*pmax)} | {b['credits']*pmin/b['brl_cost']:.2f}× |")
    return '\n'.join(out)

def unidades():
    out = ['| Item | Créditos | Custo real (US$) | Custo real (R$) | Margem no pior pacote | Fonte |', '|---|---|---|---|---|---|']
    for k, u in P['unidades'].items():
        c = u['usd'] * P['usd_brl']
        out.append(f"| {u['label']} (por {u['por']}) | {u['creditos']} | {u['usd']} | {brl(c)} | {u['creditos']*pmin/c:.2f}× | {u['fonte']} |")
    for k, m in P['motores_video'].items():
        c = m['usd_s'] * P['usd_brl']
        out.append(f"| {m['label']} (por segundo) | {m['creditos_s']} | {m['usd_s']} | {brl(c)} | {m['creditos_s']*pmin/c:.2f}× | {m['fonte']} |")
    return '\n'.join(out)

def produtos():
    out = ['| Tipo | Nome | Créditos | Preço | R$ por crédito | Margem mínima |', '|---|---|---|---|---|---|']
    for tipo, lst in (('Pacote', P['pacotes']), ('Plano mensal', P['planos'])):
        for p in lst:
            pc = p['preco_brl'] / p['creditos']
            out.append(f"| {tipo} | {p['nome']} | {num(p['creditos'])} | {brl(p['preco_brl'])} | {pc:.4f} | {pc / P['credito_custo_base_brl']:.2f}× |")
    return '\n'.join(out)

if __name__ == '__main__':
    print('### Preço de cada unidade\n'); print(unidades())
    print('\n### Pacotes e planos\n'); print(produtos())
    for s in ('lofi_webcomic', 'ilustrado_quente'):
        print(f"\n### Custo por vídeo: visual {catalog.estilos()[s]['label']} (imagem a cada {catalog.estilos()[s]['segundos_por_imagem']} s)\n"); print(tabela(s))
