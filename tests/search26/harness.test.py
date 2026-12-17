"""Testa o próprio avaliador com três fichas fictícias do sistema de teste, não da reserva."""
import unittest
from assess import matching, pending_named, qualifies
from assess import identity_overlap, exact_in, qualifies_qualifier

def toy_record():
    q='Licença de imagem e confira se saiu o pedido, sem abrir credenciais.'
    def span(s): return dict(text=s,start=q.index(s),end=q.index(s)+len(s))
    return dict(query=q,utf16=len(q),aspects=[
      dict(state='supported',reference=None,spans=[span('Licença de imagem')],qrels={'direitos-autorais/uso':3},
        qualifiers=[span('sem abrir credenciais')]),
      dict(state='unavailable',reference=None,spans=[span('confira se saiu o pedido')],qrels={},qualifiers=[])])

class Match(unittest.TestCase):
    def test_distinct_axes(self):
        row=toy_record()
        ans=[dict(text='Licença de imagem',state='supported',sections=['direitos-autorais/uso']),
             dict(text='confira se saiu o pedido',state='unavailable',sections=[])]
        self.assertEqual(matching(row,ans,{},[],True),{0:0,1:1})
        self.assertEqual(len(matching(row,[dict(text=row['query'],state='supported',sections=['direitos-autorais/uso'])],{},[],True)),1)
    def test_context_is_not_evidence(self):
        g=toy_record()['aspects'][0]
        a=dict(state='supported',sections=['direitos-autorais/uso'],hasExplicitEvidence=True,sources=[])
        self.assertFalse(qualifies(g,a,{},[]))
        a['sources']=[dict(kind='direct',refs=['fonte'],text='trecho',parent='direitos-autorais/uso')]
        self.assertTrue(qualifies(g,a,{},[]))
    def test_unresolved_named_not_automatic(self):
        row=toy_record();g=row['aspects'][1]
        reply=dict(planned=[],shown=[],remainder=[dict(text='confira se saiu o pedido, sem abrir credenciais.')])
        self.assertTrue(pending_named(g,reply,row))
        self.assertFalse(pending_named(g,dict(planned=[],shown=[],remainder=[dict(text='Pode ter faltado uma parte')]),row))
        self.assertEqual(matching(row,[dict(text='confira se saiu o pedido',state='budget',sections=[])],{},[]),{})
    def test_conditional_and_literal(self):
        g=toy_record()['aspects'][0]
        self.assertEqual(qualifies_qualifier(g,dict(text='Licença de imagem sem abrir credenciais')),dict(explicit=False,text_preserved=True))
        x=dict(reference=dict(target='fake/19',locator='paragrafo-2',status='H'))
        self.assertFalse(exact_in(x,[dict(target='fake/19',locator='§ 2º',historical=False)],True))
        self.assertTrue(exact_in(x,[dict(target='fake/19',locator='§ 2º',historical=True)],True))

if __name__=='__main__':unittest.main()
