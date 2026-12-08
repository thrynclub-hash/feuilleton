"""Cores por clima (ato) e palavras-chave das legendas (verde = dinheiro, vermelho = problema)."""
import re

ATO_LUZ = {
    'dor': 'cold blue-gray palette, overcast dim light, muted desaturated colors',
    'correria': 'cool neutral palette, harsh fluorescent and phone-screen light',
    'virada': 'first warm orange light entering the scene, golden hour beginning',
    'recompensa': 'warm golden and orange palette, soft sunlight, cozy and peaceful',
}
ATO_GRADE = {  # gradação de cor aplicada no painel (multiplicadores R,G,B, saturação, brilho)
    'dor': (0.88, 0.95, 1.10, 0.72, 0.92),
    'correria': (0.95, 0.99, 1.05, 0.88, 0.97),
    'virada': (1.06, 1.00, 0.92, 1.00, 1.02),
    'recompensa': (1.12, 1.02, 0.86, 1.08, 1.05),
}
VERDE = ['dinheiro', 'pix', 'salário', 'salario', 'lucro', 'renda', 'grana', 'reais', 'mil', 'livre', 'liberdade',
         'paz', 'cliente', 'clientes', 'venda', 'vendas', 'vendeu', 'ganhou', 'ganhar', 'ganha', 'pagamento', 'caiu', 'sucesso', 'sonho', 'r$']
VERMELHO = ['dívida', 'divida', 'dívidas', 'boleto', 'boletos', 'conta', 'contas', 'aluguel', 'juros', 'cansado', 'cansada', 'cansaço',
            'chefe', 'atrasado', 'atrasada', 'medo', 'demissão', 'demitido', 'fome', 'sozinho', 'sozinha', 'nunca', 'falta', 'faltou',
            'negativo', 'negativado', 'perdeu', 'perder', 'crise', 'lotado']
_NUM_RS = re.compile(r'^r\$|^\d+[.,]?\d*(mil|k)?$', re.I)

def _bare(w):
    return re.sub(r'^[^\wR$]+|[^\w]+$', '', w.lower())

def keyword_color(word, prev=''):
    """'verde' (dinheiro), 'vermelho' (problema) ou None."""
    b = _bare(word)
    if not b: return None
    if b in VERDE or b.startswith('r$') or (_NUM_RS.match(b) and _bare(prev) in ('r$',)):
        return 'vermelho' if _bare(prev) in ('zero', 'nenhum', 'nenhuma', 'sem', 'nunca', 'perdeu') else 'verde'
    if b in VERMELHO: return 'vermelho'
    return None


# efeitos procedurais do Narrado Vivo, escolhidos pelo texto da cena
EFEITOS = [('chuva', ('chuva', 'chovendo', 'tempestade', 'garoa')), ('tela', ('celular', 'tela', 'notebook', 'computador', 'app', 'aplicativo', 'pix', 'notificação')),
           ('poeira', ('quarto', 'casa', 'manhã', 'sol', 'janela', 'café', 'cafe')), ('noite', ('noite', 'madrugada', 'escuro'))]

def effects_for(text, act):
    low = text.lower(); fx = [name for name, keys in EFEITOS if any(k in low for k in keys)]
    if act in ('virada', 'recompensa') and 'poeira' not in fx: fx.append('poeira')
    return fx[:2] + ['grao']

