"""Explicit local diagnostic. At most two real API calls; no user data, key or answer printed."""
import sys, os, json
from pathlib import Path
from urllib.error import HTTPError, URLError
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from backend import chat

def show(label,status,result):
    safe={k:v for k,v in result.items() if k in ('code','provider_status','provider_code','provider_type','provider_param','error','mode')}
    print(label+': '+json.dumps({'status':status,**safe},ensure_ascii=True))

def main():
    try: cfg=chat.env()
    except (OSError,UnicodeError):print('ERRO: arquivo .env ilegivel. Salve como UTF-8.');return 2
    key=cfg.get('GROQ_API_KEY','').strip()
    print('Modelo: '+chat.POLICY['model'])
    print('Chave: '+('presente' if key else 'ausente')+'; origem: '+('variavel de ambiente (tem precedencia)' if 'GROQ_API_KEY' in os.environ else 'arquivo .env'))
    print('Modo real: '+('habilitado' if cfg.get('LEI_CHAT_ENABLED')=='1' else 'desabilitado')+'; previa: '+('ativa' if cfg.get('LEI_CHAT_PREVIEW')=='1' else 'inativa'))
    if not key or cfg.get('LEI_CHAT_ENABLED')!='1':
        print('Configure GROQ_API_KEY no .env. Se houver flags antigas, remova-as ou confira se o modo real esta habilitado. Nenhuma chamada realizada.');return 2
    print('Este diagnostico envia ate duas consultas sinteticas ao Groq e pode consumir sua cota. Nao envia dados pessoais.')
    if input('Autoriza? [S/N, padrao N]: ').strip().upper()!='S':print('Cancelado.');return 0
    minimal={'model':chat.POLICY['model'],'messages':[{'role':'user','content':'Responda apenas: OK.'}],'max_completion_tokens':512,'reasoning_effort':'low','include_reasoning':False,'temperature':1,'stream':False}
    try:result=chat.request_groq(minimal,key)
    except HTTPError as exc:
        try:raw=exc.read(8192)
        except OSError:raw=b''
        show('1/2 API direta',*chat.provider_failure(exc.code,raw));return 1
    except (URLError,OSError) as exc:show('1/2 API direta',*chat.network_failure(exc));return 1
    except (ValueError,TypeError):print('1/2 API direta: resposta JSON invalida.');return 1
    direct_status,response=chat.response_answer(result);show('1/2 API direta (HTTP recebido)',direct_status,response)
    status,response=chat.call({'consent':True,'question':'Qual o prazo de proteção do software?'},settings=cfg)
    show('2/2 Pipeline completo',status,response)
    if status==200 and response.get('mode')=='groq':
        print('OK: pipeline recebeu resposta final do provedor.' if direct_status==200 else 'Pipeline OK; a consulta direta recebeu HTTP, mas nao produziu texto final.')
        return 0 if direct_status==200 else 1
    print('Falha no pipeline. Envie somente estas linhas de diagnostico; nunca o .env.');return 1
if __name__=='__main__':raise SystemExit(main())
