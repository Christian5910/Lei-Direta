import sys,unittest,io,json,ssl,socket
from pathlib import Path
from urllib.error import HTTPError,URLError
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from backend import chat
CFG={'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'gsk_TEST_SECRET'}
REQ={'consent':True,'question':'Qual o prazo de proteção do software?'}
class Errors(unittest.TestCase):
 def test_provider_codes(self):
  for upstream,expected,code in [(400,502,'groq_request'),(401,502,'groq_auth'),(403,502,'groq_permission'),(404,502,'groq_model'),(429,429,'groq_rate_limit'),(503,503,'groq_capacity'),(504,504,'groq_timeout'),(502,502,'groq_upstream')]:
   with self.subTest(upstream=upstream):
    def transport(*_):raise HTTPError('https://api.groq.com',upstream,'secret',{},io.BytesIO(b'{"error":{"message":"gsk_TEST_SECRET private content","code":"invalid_request_error","param":"temperature","type":"gsk_TEST_SECRET"}}'))
    status,result=chat.call(REQ,CFG,transport);self.assertEqual((status,result['code'],result['provider_status']),(expected,code,upstream));self.assertEqual(result['provider_param'],'temperature');self.assertNotIn('gsk_TEST_SECRET',json.dumps(result));self.assertNotIn('private content',json.dumps(result))
 def test_network(self):
  for exc,code in [(ssl.SSLError('secret'),'groq_tls'),(socket.gaierror('secret'),'groq_dns'),(TimeoutError('secret'),'groq_timeout'),(ConnectionResetError('secret'),'groq_network')]:
   with self.subTest(code=code):
    def transport(*_):raise URLError(exc)
    status,r=chat.call(REQ,CFG,transport);self.assertEqual(r['code'],code);self.assertNotIn('secret',r['error'])
 def test_length_empty_and_format(self):
  for response,code in [({'choices':[{'message':{'content':None},'finish_reason':'length'}]},'groq_token_budget'),({'choices':[{'message':{'content':''}}]},'groq_empty'),({},'groq_response_format')]:
   self.assertEqual(chat.call(REQ,CFG,lambda *_:response)[1]['code'],code)
 def test_corpus_failure_no_remote(self):
  with patch.object(chat,'payload',side_effect=ValueError('private')):
   status,r=chat.call(REQ,CFG,lambda *_:self.fail('network'));self.assertEqual((status,r['code']),(500,'local_corpus'));self.assertNotIn('private',r['error'])
 def test_env_error(self):
  with patch.object(chat,'env',side_effect=UnicodeError('private')):
   self.assertEqual(chat.call(REQ)[1]['code'],'local_env')
 def test_success_no_reasoning_exposed(self):
  status,r=chat.call(REQ,CFG,lambda *_:{'choices':[{'message':{'content':'Resposta simulada','reasoning':'private reasoning'},'finish_reason':'stop'}]});self.assertEqual(status,200);self.assertNotIn('private reasoning',json.dumps(r))
if __name__=='__main__':unittest.main(verbosity=2)
