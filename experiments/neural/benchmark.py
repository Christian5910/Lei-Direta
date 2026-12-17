"""Build vectors and benchmark in the same local browser Worker used by the optional UI."""
import argparse, json, math, re, statistics, sys, threading, time
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
from prepare import LOCK, sha
from serve import server

BROWSER_RPC = r"""
async ([op, texts]) => {
  if (!window.labWorker) window.labWorker = new Worker('/worker.mjs',{type:'module'});
  const w=window.labWorker, id=self.crypto.randomUUID(), start=performance.now();
  return new Promise((resolve,reject)=>{
    let h;
    const clear=()=>{clearTimeout(h); w.removeEventListener('error',err); w.removeEventListener('message',got);};
    const err=e=>{clear();reject(Error(e.message||'Worker error'));};
    const got=({data:x})=>{
      if (x.id !== id) return;
      clear();
      if(x.type==='error')reject(Error(x.reason));
      else resolve({...x, totalMs:performance.now()-start});
    };
    h=setTimeout(()=>{clear();reject(Error('Tempo limite do worker excedido'));},120000);
    w.addEventListener('message', got); w.addEventListener('error',err);
    w.postMessage({id,op,texts});
  });
}
"""

def groups(query, records, vectors):
    ranks = sorted(zip(records,vectors), key=lambda row:sum(x*y for x,y in zip(query,row[1])),reverse=True)
    return list(dict.fromkeys(r.get('parent',r['id']) for r,v in ranks))

def guarded_fusion(lex, neural):
    order={k:i+1 for i,k in enumerate(lex)}
    near={k:i+1 for i,k in enumerate(neural)}
    return sorted(lex,key=lambda k:-(0.8/(20+order[k])+0.2/(20+near.get(k,len(neural)+1))))

def metrics(rows, key):
    positive=[r for r in rows if r['judgments']]
    negative=[r for r in rows if not r['judgments']]
    found=[]; mrr=[]; discount=[]
    for row in positive:
        ranking=row[key][:10]
        grades=[row['judgments'].get(r,0) for r in ranking]
        found.append(any(x>=2 for x in grades[:5]))
        mrr.append(next((1/(i+1) for i,x in enumerate(grades) if x>=2),0))
        ideal=sorted(row['judgments'].values(),reverse=True)[:10]
        dcg=lambda gp:sum((2**x-1)/math.log2(i+2) for i,x in enumerate(gp))
        discount.append(dcg(grades)/dcg(ideal))
    return {'answerable':len(positive),'top5':sum(found),'negatives':len(negative),
            'abstained':sum(not r[key] for r in negative),'mrr10':round(statistics.mean(mrr),4),
            'ndcg10_partial':round(statistics.mean(discount),4)}

def norm(v): return math.sqrt(sum(x*x for x in v))
def percentile(x,p):return round(sorted(x)[math.ceil(len(x)*p)-1],1)
def inspect_cache(page):
    return page.evaluate("async () => ({cacheStorage:await caches.keys(),worker:'serviceWorker' in navigator && !!navigator.serviceWorker.controller})")
def memory():
    try:
        import psutil
        return lambda:sum(p.memory_info().rss for p in psutil.Process().children(recursive=True) if p.is_running())
    except ImportError:
        return lambda:None

def run(runtime, baseline, output, executable, browser='chromium', limited=False):
    """No live user data, no outbound requests, and no model warm state before the test."""
    manifest=json.loads((runtime/'manifest.json').read_text(encoding='utf-8'))
    for f,(bytes_,digest) in manifest['assets'].items():
        p=runtime/f
        assert p.stat().st_size==bytes_ and sha(p)==digest,f
    packed=baseline/'data/search.js'
    raw=packed.read_text(encoding='utf-8')
    records=json.loads(raw.removeprefix('window.SEARCH_INDEX=').rstrip().rstrip(';'))['records']
    original=json.loads((baseline/'docs/quality/v22/evidence/search-heldout-hybrid.json').read_text(encoding='utf-8'))
    queries=[dict(id=q['id'],q=q['query'],
                  judgments={} if q['judgments_complete'] else q['judgments'],lexical=q['ranking']) for q in original['queries']]
    if limited:
        records=records[:8]
        queries=queries[:2]+queries[-1:]
    texts=[f"{r['title']}. {r.get('summary') or r['text']}" for r in records]
    http=server(runtime)
    thread=threading.Thread(target=http.serve_forever,daemon=True); thread.start()
    origin=f'http://127.0.0.1:{http.server_port}'
    network=[]; signals=[]; reported=[]; reading=memory()
    def sample():
        while not halted.wait(.15):
            try:
                v=reading()
                if isinstance(v,int):signals.append(v)
            except Exception:
                pass
    halted=threading.Event()
    rss=threading.Thread(target=sample,daemon=True); rss.start()
    try:
      with sync_playwright() as p:
        kwargs={'headless':True}
        if executable: kwargs['executable_path']=str(executable)
        if browser=='chromium': kwargs['args']=['--disable-dev-shm-usage','--enable-precise-memory-info']
        b=getattr(p,browser).launch(**kwargs)
        ctx=b.new_context(service_workers='block')
        def filter_req(route):
            u=route.request.url
            network.append(u)
            if u.startswith(origin+'/'):route.continue_()
            else:route.abort()
        ctx.route('**/*',filter_req)
        page=ctx.new_page()
        page.on('pageerror', lambda e:reported.append(str(e)))
        nav=page.goto(origin+'/')
        assert nav and 'wasm-unsafe-eval' in nav.headers['content-security-policy']
        page.locator('#on').wait_for()
        expect(page.locator('#on')).to_be_enabled()
        assert all(not u.startswith(origin+'/model/') and not u.startswith(origin+'/vendor/') for u in network)
        before=reading()
        cold=page.evaluate(BROWSER_RPC,['init',[]])
        print(f"Worker {browser} iniciou em {cold['totalMs']:.1f} ms",file=sys.stderr)
        # Use identical WASM, tokenizer and pooling during index build and at query time.
        vectors=[]; started=time.monotonic()
        for start in range(0,len(texts),8):
            m=page.evaluate(BROWSER_RPC,['passage',texts[start:start+8]])
            vectors.extend(m['vectors'])
        precompute=time.monotonic()-started
        assert len(vectors)==len(records) and all(len(v)==LOCK['dimensions'] and abs(norm(v)-1)<2e-6 for v in vectors)
        index={'revision':LOCK['revision'],'runtimeVersion':LOCK['runtime']['version'],'dimensions':LOCK['dimensions'],
               'corpusSHA256':sha(packed),'records':[
                 {**{k:r[k] for k in ('id','parent','title') if k in r},'vector':v} for r,v in zip(records,vectors)]}
        (runtime/'embeddings.json').write_text(json.dumps(index,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
        latency=[]
        for q in queries:
            m=page.evaluate(BROWSER_RPC,['query',[q['q']]])
            v=m['vectors'][0]
            assert len(v)==384 and abs(norm(v)-1)<2e-6
            a=groups(v,records,vectors)
            q['neural']=a[:10]             # No threshold: do not misinterpret it as abstention.
            q['guardedFusion']=guarded_fusion(q['lexical'],a)
            latency.append(m['totalMs'])
        after=inspect_cache(page)
        assert after=={'cacheStorage':[],'worker':False}
        assert reported==[],reported
        remote=[u for u in network if not u.startswith(origin+'/')]
        assert remote==[],remote
        page.evaluate('window.labWorker.terminate()')

        # Test user action and cancellation separately from the metrics run.
        cancel_phase='initialization'
        if browser=='chromium':
            cdp=ctx.new_cdp_session(page)
            cdp.send('Network.enable')
            cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':50,'downloadThroughput':1_000_000,'uploadThroughput':1_000_000})
            with page.expect_request('**/model/onnx/model_quantized.onnx',timeout=35000):
                page.locator('#on').click()
            page.locator('#off').click()
            expect(page.locator('#status')).to_have_text(re.compile('^Modelo removido'))
            cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':0,'downloadThroughput':-1,'uploadThroughput':-1})
            cancel_phase='during throttled ONNX request'
        else:
            page.locator('#on').click()
            page.locator('#off').click()
            expect(page.locator('#status')).to_have_text(re.compile('^Modelo removido'))
        page.locator('#on').click()
        expect(page.locator('#status')).to_have_text(re.compile('^Modelo disponível'),timeout=90000)
        page.locator('#query').fill(queries[0]['q'])
        page.locator('#search').click()
        page.locator('#results li').first.wait_for(timeout=20000)
        assert page.locator('#results li').count()==5
        page.locator('#off').click()
        assert page.locator('#results li').count()==0 and page.locator('#query').is_disabled()
        assert not [u for u in network if not u.startswith(origin+'/')],network
        assert inspect_cache(page)==after
        report={'browser':f'{browser} {b.version}', 'model':LOCK['model'],'modelRevision':LOCK['revision'],
                'runtimeVersion':LOCK['runtime']['version'],'backend':'ONNX WASM, 1 thread, Web Worker',
                'runtimeManifest':manifest,'corpusSHA256':sha(packed),'indexBytes':(runtime/'embeddings.json').stat().st_size,
                'records':len(records),'queries':len(queries),'countRequestsNonLocal':0,
                'workerColdMs':round(cold['totalMs'],1),'buildIndexSeconds':round(precompute,1),
                'warmQueryMedianMs':round(statistics.median(latency),1),'warmQueryP95Ms':percentile(latency,.95),
                'beforeWorkerProcessTreeRSSBytes':before,'sampledPeakProcessTreeRSSBytes':max(signals,default=None),
                'checks':{'cacheStorageKeys':after['cacheStorage'],'serviceWorkerControlled':after['worker'],
                          'noModelBeforeActivation':True,'canceledInSession':True,'cancellationPhase':cancel_phase,'clearedAfterRemoval':True},
                'metrics':({key:metrics(queries,key) for key in ('lexical','neural','guardedFusion')} if not limited else None),
                'judgments':'Julgamentos parciais internos conhecidos, Lei Direta 2.2; não são independentes ou inéditos.',
                'rows':[{k:v for k,v in q.items() if k!='q'} for q in queries]}
        b.close()
        output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
      return report
    finally:
      halted.set(); http.shutdown(); http.server_close()

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--runtime',required=True,type=Path)
    cli.add_argument('--baseline',required=True,type=Path)
    cli.add_argument('--output',required=True,type=Path)
    cli.add_argument('--browser',default='chromium',choices=['chromium','firefox','webkit'])
    cli.add_argument('--executable',type=Path)
    cli.add_argument('--smoke',action='store_true',help='Apenas oito documentos e três consultas; sem métricas de relevância.')
    args=cli.parse_args()
    r=run(args.runtime,args.baseline,args.output,args.executable,args.browser,args.smoke)
    print(json.dumps({k:v for k,v in r.items() if k not in ('rows','runtimeManifest')},ensure_ascii=False,indent=2))
