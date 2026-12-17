"""Serve only the allowlisted local neural laboratory on a loopback interface."""
import argparse,shutil
from pathlib import Path
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from prepare import LOCK, TARGET

HERE = Path(__file__).resolve().parent
BASE = {'/':'index.html', '/app.mjs':'app.mjs','/worker.mjs':'worker.mjs','/lab.css':'lab.css'}
MIMES = {'.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.onnx':'application/octet-stream','.wasm':'application/wasm','.json':'application/json','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8'}
CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"

def server(runtime, port=0):
    runtime = runtime.resolve()
    expected = {'model/' + ('onnx/model_quantized.onnx' if name == TARGET else name) for name in LOCK['files']}
    expected.update('vendor/' + name for name in LOCK['runtime']['browserFiles'])
    expected.update(('vendor/LICENSE-transformers.txt','manifest.json','embeddings.json'))
    files = {k:HERE/v for k,v in BASE.items()}
    for name in expected:
        f = runtime / name
        if f.resolve().is_relative_to(runtime) and not f.is_symlink():
            files['/' + name] = f
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            file = files.get(self.path)
            if file is None or not file.is_file():
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header('Content-Type', MIMES.get(file.suffix,'application/octet-stream'))
            self.send_header('Cache-Control','no-store')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Security-Policy',CSP)
            self.send_header('Content-Length',str(file.stat().st_size))
            self.end_headers()
            try:
                with file.open('rb') as source:
                    shutil.copyfileobj(source,self.wfile)
            except (ConnectionResetError,BrokenPipeError):
                pass
        def log_message(self, *_):
            pass
    return ThreadingHTTPServer(('127.0.0.1',port),Handler)

if __name__ == '__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--runtime',type=Path,required=True)
    arg.add_argument('--port',type=int,default=8765)
    prm=arg.parse_args()
    with server(prm.runtime,prm.port) as http:
        print(f'http://127.0.0.1:{http.server_port}/',flush=True)
        http.serve_forever()
