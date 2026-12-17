"""Regression: local preview must not write user supplied targets to stderr."""
import subprocess,sys,urllib.request,urllib.error,socket
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
p=subprocess.Popen([sys.executable,str(ROOT/'server.py'),'--port','0'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
try:
 url=p.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 secret='MARCADOR_PRIVADO_TESTE'
 for suffix,status in [('?consulta='+secret,200),(secret,404)]:
  try:
   with urllib.request.urlopen(url+suffix,timeout=5) as r: got=r.status
  except urllib.error.HTTPError as e: got=e.code
  assert got==status,(suffix,got)
 # A malformed request may also cause the base handler to log the full target.
 with socket.create_connection(('127.0.0.1',int(url.split(':')[-1].strip('/'))),timeout=5) as sock:
  sock.sendall(f'GET /{secret} INVALID\r\n\r\n'.encode());sock.recv(4096)
finally:
 p.terminate();_,err=p.communicate(timeout=5)
assert secret not in err,err
assert 'GET 200' in err and 'GET 404' in err,err
print('OK: 200, 404 e solicitação inválida sem conteúdo de consulta nos logs.')
