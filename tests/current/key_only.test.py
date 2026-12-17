"""Key-only configuration, no external API requests."""
import sys, tempfile, unittest, os
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from backend import chat

class KeyOnly(unittest.TestCase):
 def test_defaults(self):
  for cfg,enabled in [({},'0'),({'GROQ_API_KEY':'  synthetic  '},'1'),({'GROQ_API_KEY':'synthetic','LEI_CHAT_ENABLED':'0'},'0'),({'GROQ_API_KEY':'synthetic','LEI_CHAT_PREVIEW':'1'},'0'),({'GROQ_API_KEY':'synthetic','LEI_CHAT_PREVIEW':'1','LEI_CHAT_ENABLED':'1'},'1')]:
   out=chat.settings_with_defaults(cfg);self.assertEqual(out['LEI_CHAT_ENABLED'],enabled);self.assertEqual(out['LEI_WEB_PROVIDER'],'groq')
 def test_env_file(self):
  with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,{},clear=True):
   p=Path(tmp);(p/'.env').write_text('GROQ_API_KEY=synthetic\n',encoding='utf-8')
   with patch.object(chat,'ROOT',p/'backend'):
    self.assertEqual(chat.env()['LEI_CHAT_ENABLED'],'1')
    with patch.dict(os.environ,{'GROQ_API_KEY':'runtime'}):self.assertEqual(chat.env()['GROQ_API_KEY'],'runtime')
 def test_request(self):
  req={'consent':True,'knowledge_mode':'expanded','question':'O que é a Lei Felca?','web_consent':True};calls=[]
  def mock(body,key):
   calls.append(body);self.assertEqual(key,'synthetic');return {'choices':[{'message':{'content':'Resposta simulada'},'finish_reason':'stop'}]}
  status,result=chat.call(req,{'GROQ_API_KEY':'synthetic'},mock);self.assertEqual(status,200);self.assertEqual(result['mode'],'groq');self.assertTrue(calls[0]['tools']);self.assertEqual(len(calls),1)
  for cfg in ({},{'GROQ_API_KEY':' '},{'GROQ_API_KEY':'synthetic','LEI_CHAT_ENABLED':'0'}):self.assertEqual(chat.call(req,cfg,mock)[0],503)
  self.assertEqual(chat.call(req,{'LEI_CHAT_PREVIEW':'1','GROQ_API_KEY':'synthetic'},mock)[1]['mode'],'preview');self.assertEqual(len(calls),1)
if __name__=='__main__':unittest.main()
