import sys,json,unittest,hashlib,threading,urllib.request,urllib.error,os,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from backend import chat
from server import Handler,ThreadingHTTPServer,PUBLIC
class Chat(unittest.TestCase):
 def test_corpus(self):
  rows=json.loads((chat.CORPUS/'index.json').read_text());self.assertEqual(len(rows),128)
  for r in rows:
   self.assertEqual(hashlib.sha256((chat.CORPUS/r['file']).read_bytes()).hexdigest(),r['sha256']);self.assertIn(r['route'],PUBLIC)
  self.assertFalse(any(x.startswith(('backend/','netlify/','.env')) for x in PUBLIC))
 def test_retrieval(self):
  for q,target in [('Como registrar uma marca?','marcas/marca'),('Qual o prazo de proteção do software?','software/protecao'),('Quero usar capas de livros no meu site','direitos-autorais/catalogo'),('Como fazer um mapa de dados pessoais?','ferramentas/mapa-dados')]:
   self.assertIn(target,[r['id'] for r in chat.select(q)],q)
  self.assertEqual(chat.select('Como assar uma pizza?'),[])
 def test_disabled(self):self.assertEqual(chat.call({'consent':True,'question':'proteção de software'},{} )[0],503)
 def test_consent(self):self.assertEqual(chat.call({'question':'proteção de software'},{'LEI_CHAT_PREVIEW':'1'})[0],400)
 def test_preview(self):
  code,r=chat.call({'consent':True,'question':'proteção de software'},{'LEI_CHAT_PREVIEW':'1'},lambda *_:self.fail('external call'));self.assertEqual(code,200);self.assertEqual(r['mode'],'preview');self.assertNotIn('text',r['readings'][0])
 def test_factual(self):
  code,r=chat.call({'consent':True,'question':'Qual o resultado do meu processo?'},{'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'synthetic'},lambda *_:self.fail('external call'));self.assertEqual(code,200);self.assertEqual(r['mode'],'local-limit')
 def test_history_and_mock(self):
  h=[{'question':f'Pergunta {i}','answer':f'Resposta {i}'} for i in range(5)]
  def transport(body,key):
   self.assertEqual(body['model'],'openai/gpt-oss-120b');self.assertEqual(body['max_completion_tokens'],2048);self.assertEqual(len(json.loads(body['messages'][1]['content'])['previous_pairs']),5);self.assertEqual(key,'synthetic');return {'choices':[{'message':{'content':'Resposta simulada, não jurídica.'}}]}
  req={'consent':True,'question':'proteção de software','history':h}
  self.assertEqual(chat.call(req,{'LEI_CHAT_ENABLED':'1','GROQ_API_KEY':'synthetic'},transport)[1]['mode'],'groq');req['history']=h+[h[0]];self.assertEqual(chat.call(req,{},transport)[0],400)
 def test_http(self):
  with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
   thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();url=f'http://127.0.0.1:{server.server_port}';old=os.environ.get('LEI_CHAT_PREVIEW');os.environ['LEI_CHAT_PREVIEW']='1'
   try:
    for p in ('/.env','/backend/corpus/index.json','/backend/corpus/software--protecao.txt','/netlify/functions/chat.mjs'):
     with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(url+p);self.assertEqual(e.exception.code,404)
    raw=json.dumps({'consent':True,'question':'proteção de software'}).encode();req=urllib.request.Request(url+'/api/chat',data=raw,headers={'Origin':url,'Content-Type':'application/json'})
    with urllib.request.urlopen(req) as r:self.assertEqual(json.load(r)['mode'],'preview');self.assertEqual(r.headers['Cache-Control'],'no-store')
    req=urllib.request.Request(url+'/api/chat',data=raw,headers={'Origin':'https://example.invalid','Content-Type':'application/json'})
    with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(req)
    self.assertEqual(e.exception.code,403)
   finally:
    if old is None:os.environ.pop('LEI_CHAT_PREVIEW',None)
    else:os.environ['LEI_CHAT_PREVIEW']=old
    server.shutdown();thread.join()
if __name__=='__main__':unittest.main(verbosity=2)
