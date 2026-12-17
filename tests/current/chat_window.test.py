import sys,json,unittest
from pathlib import Path
R=Path(__file__).resolve().parents[2];sys.path.insert(0,str(R))
from backend import chat
class Window(unittest.TestCase):
 def test_full_pairs(self):
  h=[{'question':f'Pergunta {i}','answer':f'Resposta {i}: '+ 'texto integral ç '*600} for i in range(1,6)]
  q={'consent':True,'knowledge_mode':'expanded','question':'Qual foi minha primeira pergunta?','history':h,'web_consent':True}
  def mock(body,key):
   data=json.loads(body['messages'][1]['content']);self.assertEqual(data['previous_pairs'],h);self.assertEqual(data['evidence'],[]);self.assertNotIn('tools',body);self.assertFalse(body['include_reasoning']);return {'choices':[{'message':{'content':'Resposta completa '+ 'a'*13000}}]}
  status,result=chat.call(q,{'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'synthetic'},mock);self.assertEqual(status,200);self.assertGreater(len(result['answer']),12000)
  self.assertGreater(len(json.dumps(q).encode()),32768);self.assertEqual(chat.call({**q,'history':h+h[:1]}, {}, mock)[0],400)
 def test_retry(self):
  code,result=chat.provider_failure(429,b'{"error":{"code":"rate_limit_exceeded"}}',{'Retry-After':'12.5'});self.assertEqual(code,429);self.assertEqual(result['retry_after_seconds'],13);self.assertEqual(result['code'],'groq_rate_limit')
  self.assertNotIn('retry_after_seconds',chat.provider_failure(429,b'',{'Retry-After':'invalid'})[1])
 def test_evidence(self):
  rows=chat.select('O que é a Lei Felca?');body=chat.payload('O que é a Lei Felca?',[],rows,True);e=json.loads(body['messages'][1]['content'])['evidence'];self.assertEqual(len(e),4);self.assertLessEqual(sum(len(x['text']) for x in e),4800)
if __name__=='__main__':unittest.main(verbosity=2)
