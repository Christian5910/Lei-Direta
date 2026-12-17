"""v2.6: same atomic update checks, including upgrade from v2.5."""
import sys
from base64 import b64encode
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import copytree, copyfile
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic
from urllib.parse import urlsplit
import json, os
from playwright.sync_api import sync_playwright, expect

R = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[2]
OLD = Path(os.environ['PORTAL_PREVIOUS_DIST']).resolve()
NEW = Path(os.environ.get('PORTAL_TEST_DIST', R / 'dist')).resolve()
OLDTAG = (OLD / 'sw-version.txt').read_text().splitlines()[0]
NEWTAG = (NEW / 'sw-version.txt').read_text().splitlines()[0]
assert OLDTAG.startswith(('2.0-', '2.1-', '2.2-', '2.3-', '2.4-', '2.5-')) and NEWTAG != OLDTAG
PREFIX = '/consulta/'
old_index_hash = sha256((OLD / 'data/search.js').read_bytes()).hexdigest()
new_index_hash = sha256((NEW / 'data/search.js').read_bytes()).hexdigest()
old_engine_hash = sha256((OLD / 'assets/search.js').read_bytes()).hexdigest()
new_engine_hash = sha256((NEW / 'assets/search.js').read_bytes()).hexdigest()
assert old_engine_hash != new_engine_hash, 'O upgrade deve exercitar motores de versões diferentes'

class Handler(SimpleHTTPRequestHandler):
    dist = OLD
    failed = False
    bad_requests = 0
    data = []

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(type(self).dist), **kwargs)

    def translate_path(self, path):
        parsed = urlsplit(path)
        if not parsed.path.startswith(PREFIX):
            return str(self.dist / 'outside-test-scope-does-not-exist')
        return super().translate_path('/' + parsed.path[len(PREFIX):])

    def do_GET(self):
        parsed = urlsplit(self.path)
        if 'q=' in parsed.query or 'dossie=' in parsed.query:
            self.data.append(self.path)
        if parsed.path == '/observador':
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(b'<!doctype html><title>Observador de teste</title>')
        elif type(self).failed and parsed.path == PREFIX + 'data/search.js':
            type(self).bad_requests += 1
            self.send_error(404)
        else:
            super().do_GET()

    def worker_path(self):
        return urlsplit(self.path).path in {PREFIX + r for r in ('service-worker.js', 'sw.js', 'sw-version.txt')}

    def send_head(self):
        # Model a server that validates the worker by bytes rather than ZIP
        # timestamps; the local server's conditional HTTP is tested separately.
        if self.worker_path() and 'If-Modified-Since' in self.headers:
            del self.headers['If-Modified-Since']
        return super().send_head()

    def end_headers(self):
        if self.worker_path():
            self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *_args):
        pass

def launch(port):
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    return server

def wait_for_async(page, expression, arg=None):
    # Explicit polling: an async predicate returns a Promise immediately;
    # wait_for_function alone can incorrectly treat it as truthy.
    end = monotonic() + 65
    while monotonic() < end:
        if page.evaluate(expression, arg):
            return
        page.wait_for_timeout(100)
    raise AssertionError('O estado esperado do PWA não foi alcançado')

def repack_rollback(output):
    # Test-only rollback: previous content and the current safe lifecycle.
    # Recreating just the list or restoring the former skipWaiting worker
    # wouldn't be a coherent rollback and is deliberately not tested here.
    dest = Path(output) / 'dist'
    copytree(OLD, dest)
    copyfile(NEW / 'assets/pwa-register.js', dest / 'assets/pwa-register.js')
    resources = (OLD / 'sw-version.txt').read_text().splitlines()[1:]
    pins = json.dumps({path: 'sha256-' + b64encode(sha256((dest / path).read_bytes()).digest()).decode()
                       for path in resources}, separators=(',', ':'))
    template = (NEW / 'service-worker.js').read_text(encoding='utf-8').split('\n', 2)[2]
    tag = OLDTAG.split('-', 1)[0] + '-reversao-' + sha256((pins + template).encode()).hexdigest()[:16]
    script = f'const RELEASE={json.dumps(tag)};\nconst ASSETS={pins};\n' + template
    for name in ('service-worker.js', 'sw.js'):
        (dest / name).write_bytes(script.encode())
    (dest / 'sw-version.txt').write_bytes(('\n'.join([tag, *resources]) + '\n').encode())
    return dest, tag

def hash_asset(page, target):
    return page.evaluate("""async p=>{
      const info=await fetch(p,{cache:'no-store'});
      if(!info.ok)throw new Error('Índice indisponível: '+info.status);
      const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await info.arrayBuffer()));
      return [...hash].map(n=>n.toString(16).padStart(2,'0')).join('');
    }""", target)

server = launch(0)
port = server.server_port
host = f'http://127.0.0.1:{port}'
base = host + PREFIX
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('PORTAL_CHROMIUM'), args=['--no-sandbox', '--disable-dev-shm-usage'])
        context = browser.new_context()
        a = context.new_page()
        b = context.new_page()
        observer = context.new_page()
        observer.goto(host + '/observador')
        a.goto(base + 'temas/lgpd/direitos/index.html')
        a.wait_for_function('navigator.serviceWorker.controller', timeout=55000)
        b.goto(base + 'ferramentas/casos/index.html')
        b.wait_for_function('navigator.serviceWorker.controller', timeout=55000)
        assert a.evaluate("navigator.serviceWorker.controller.scriptURL").endswith(PREFIX + 'service-worker.js')
        assert not b.evaluate("Boolean(window.SEARCH_INDEX)")
        for page in (a, b):
            page.evaluate("window.originalController=navigator.serviceWorker.controller")
        a.locator('[data-save]').click()
        a.locator('[data-note]').click()
        a.locator('#note-value').fill('Rascunho de nota em aba aberta')
        b.locator('#project-desc').fill('Rascunho de caso em outra aba')
        a.evaluate("caches.open('cache-outro-projeto')")

        def check_update(page=a):
            return page.evaluate("""async ()=>{
              const reg=await navigator.serviceWorker.getRegistration();
              try{await reg.update();}catch{}
              const w=reg.installing??reg.waiting;
              if(!w)return null;
              if(w.state==='installed'||w.state==='redundant')return w.state;
              return new Promise(ok=>{
                const fn=()=>{if(['installed','redundant','activated'].includes(w.state)){
                  w.removeEventListener('statechange',fn);ok(w.state);
                }};
                w.addEventListener('statechange',fn);fn();
              });
            }""")

        Handler.dist = NEW
        Handler.failed = True
        outcome = check_update()
        assert outcome in ('redundant', None) and Handler.bad_requests >= 1, (outcome, Handler.bad_requests)
        keys = observer.evaluate('caches.keys()')
        assert any(k.endswith(OLDTAG) for k in keys) and not any(k.endswith(NEWTAG) for k in keys), keys
        assert 'cache-outro-projeto' in keys
        expect(a.locator('#note-value')).to_have_value('Rascunho de nota em aba aberta')
        expect(b.locator('#project-desc')).to_have_value('Rascunho de caso em outra aba')

        Handler.failed = False
        assert check_update() == 'installed'
        wait_for_async(a, "()=>navigator.serviceWorker.getRegistration().then(r=>r.waiting?.state==='installed')")
        assert a.evaluate("window.originalController===navigator.serviceWorker.controller")
        assert b.evaluate("window.originalController===navigator.serviceWorker.controller")
        keys = observer.evaluate('caches.keys()')
        assert any(k.endswith(OLDTAG) for k in keys) and any(k.endswith(NEWTAG) for k in keys), keys
        assert not b.evaluate("Boolean(window.SEARCH_INDEX)")
        assert hash_asset(b, base + 'data/search.js') == old_index_hash
        assert hash_asset(b, base + 'assets/search.js') == old_engine_hash
        b.locator('#query').fill('Artigo 52 LGPD')
        expect(b.locator('#suggest-pop')).to_be_visible()
        expect(b.locator('.suggest-row').first).to_be_visible()
        assert b.evaluate("Boolean(window.SEARCH_INDEX)")
        expect(b.locator('#project-desc')).to_have_value('Rascunho de caso em outra aba')
        expect(a.locator('#note-value')).to_have_value('Rascunho de nota em aba aberta')
        a.locator('button[value="save"]').click()
        a.close()
        assert b.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.waiting?.state==='installed')")
        b.close()

        wait_for_async(observer, """async ([scope,tag,old])=>{
          const r=await navigator.serviceWorker.getRegistration(scope);
          const keys=await caches.keys();
          return r?.active?.state==='activated'&&!r.waiting&&keys.some(k=>k.endsWith(tag))&&!keys.some(k=>k.endsWith(old));
        }""", [base, NEWTAG, OLDTAG])
        assert 'cache-outro-projeto' in observer.evaluate('caches.keys()')
        current = context.new_page()
        current.goto(base + 'espaco/index.html')
        expect(current.get_by_role('main')).to_contain_text('Rascunho de nota em aba aberta')
        assert current.locator('a[href$="temas/lgpd/direitos/index.html"]').count() >= 1
        assert hash_asset(current, base + 'data/search.js') == new_index_hash
        assert hash_asset(current, base + 'assets/search.js') == new_engine_hash
        expect(current.locator('#offline-state')).to_contain_text('Páginas prontas')
        assert current.goto(base + 'nao-publicado/index.html').status == 404

        # A missing cached resource must not trigger a false "offline ready".
        current.goto(base)
        asset = base + 'data/search.js'
        assert current.evaluate("""async ([tag,url])=>{
          const name=(await caches.keys()).find(k=>k.endsWith(tag));
          return (await caches.open(name)).delete(url);
        }""", [NEWTAG, asset])
        current.goto(base + 'temas/lgpd/direitos/index.html')
        expect(current.locator('#offline-state')).to_contain_text('cópia offline está incompleta')
        assert hash_asset(current, asset) == new_index_hash  # Online repair verifies SRI.
        current.goto(base)
        expect(current.locator('#offline-state')).to_contain_text('Páginas prontas')

        server.shutdown()
        server.server_close()
        context.set_offline(True)
        current.goto(base + 'temas/lgpd/ripd/index.html')
        expect(current.locator('h1')).to_contain_text('impacto')
        unavailable = current.goto(base + 'nao-publicado/index.html')
        assert unavailable.status == 503, unavailable.status
        expect(current.get_by_role('heading')).to_contain_text('não está disponível offline')
        context.set_offline(False)
        server = launch(port)
        assert current.reload().status == 404
        # Browser storage loss can remove the entire snapshot, not just one
        # URL. Online reads can recover their own pinned bytes but must not
        # silently mark the entire library offline-ready after this event.
        current.goto(base)
        assert current.evaluate("""async tag=>{
          const name=(await caches.keys()).find(k=>k.endsWith(tag));
          return await caches.delete(name);
        }""", NEWTAG)
        current.goto(base + 'espaco/index.html')
        expect(current.get_by_role('main')).to_contain_text('Rascunho de nota em aba aberta')
        expect(current.locator('#offline-state')).to_contain_text('cópia offline está incompleta')
        assert hash_asset(current, asset) == new_index_hash
        assert 'cache-outro-projeto' in observer.evaluate('caches.keys()')
        with TemporaryDirectory() as release:
            Handler.dist, rollback_tag = repack_rollback(release)
            assert check_update(current) == 'installed'
            current.close()
            wait_for_async(observer, """async ([scope,tag,previous])=>{
              const reg=await navigator.serviceWorker.getRegistration(scope);
              const keys=await caches.keys();
              return reg?.active?.state==='activated'&&!reg.waiting&&keys.some(k=>k.endsWith(tag))&&!keys.some(k=>k.endsWith(previous));
            }""", [base, rollback_tag, NEWTAG])
            reopened = context.new_page()
            reopened.goto(base + 'espaco/index.html')
            expect(reopened.get_by_role('main')).to_contain_text('Rascunho de nota em aba aberta')
            expect(reopened.locator('#offline-state')).to_contain_text('Páginas prontas')
            assert hash_asset(reopened, base + 'data/search.js') == old_index_hash
            assert hash_asset(reopened, base + 'assets/search.js') == old_engine_hash
            assert 'cache-outro-projeto' in observer.evaluate('caches.keys()')
            reopened.close()
        assert not Handler.data
        print('OK:', browser.version, OLDTAG, '→', NEWTAG,
              'sob /consulta/: 404 de instalação preservou a anterior; duas abas mantiveram rascunhos e o índice antigo por hash;',
              'motor conferido por hash antes, depois e no rollback; nova versão só depois da última aba; cache vizinho e dados preservados; cache degradado detectado e reparado;',
              '404 online / 503 offline; remoção do cache integral não apaga o espaço local nem declara prontidão;',
              'rollback técnico reempacotado voltou ao SHA-256 anterior e preservou os dados testados.')
        browser.close()
finally:
    server.shutdown()
    server.server_close()
