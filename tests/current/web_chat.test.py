import sys,json,unittest
from pathlib import Path
from unittest.mock import patch
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R))
from backend import chat
class WebChat(unittest.TestCase):
 def setUp(self):self.cfg={'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'synthetic'};self.q={'consent':True,'knowledge_mode':'expanded','question':'O que é a Lei Felca?','context':'legislacao/eca','web_consent':True};self.calls=[]
 def mock(self,body,key):
  self.calls.append(body);return {'choices':[{'message':{'content':'<think>privado</think>**Final**','reasoning':'não publicar'}}]}
 def test_native(self):
  status,r=chat.call(self.q,self.cfg,self.mock);self.assertEqual(status,200);self.assertEqual(r['answer'],'**Final**');self.assertEqual(r['web_status'],'groq-requested');self.assertEqual(self.calls[0]['tools'],[{'type':'browser_search'}]);self.assertFalse(self.calls[0]['include_reasoning']);self.assertIn('legislacao/ecad',[x['id'] for x in r['readings']]);self.assertIn('legislacao/eca_decreto',[x['id'] for x in r['readings']])
 def test_consent(self):
  r=chat.call({**self.q,'web_consent':False},self.cfg,self.mock)[1];self.assertEqual(r['web_status'],'not-authorized');self.assertNotIn('tools',self.calls[0])
 def test_greeting(self):
  r=chat.call({**self.q,'question':'Oi :3'},self.cfg,self.mock)[1];self.assertEqual(r['mode'],'groq');self.assertNotIn('tools',self.calls[0])
 def test_google(self):
  with patch.object(chat,'google_search',return_value=[{'title':'Fonte oficial','url':'https://www.planalto.gov.br/teste','snippet':'Exemplo simulado'}]):
   r=chat.call(self.q,{**self.cfg,'LEI_WEB_PROVIDER':'google'},self.mock)[1];self.assertEqual(r['web_status'],'google-results');self.assertIn('web_search_snippets',json.loads(self.calls[0]['messages'][1]['content']));self.assertNotIn('tools',self.calls[0])
 def test_google_missing(self):
  r=chat.call(self.q,{**self.cfg,'LEI_WEB_PROVIDER':'google'},self.mock)[1];self.assertEqual(r['web_status'],'google-unavailable')
 def test_privacy(self):
  r=chat.call({**self.q,'question':'Qual a lei atual do CPF 123.456.789-00?'},self.cfg,self.mock)[1];self.assertEqual(r['web_status'],'privacy-blocked');self.assertNotIn('tools',self.calls[0])
 def test_real_precedence(self):
  r=chat.call(self.q,{**self.cfg,'LEI_CHAT_PREVIEW':'1'},self.mock)[1];self.assertEqual(r['mode'],'groq')
 def test_incomplete_reasoning(self):self.assertEqual(chat.response_answer({'choices':[{'message':{'content':'<think>privado'}}]})[0],502)
if __name__=='__main__':unittest.main(verbosity=2)
