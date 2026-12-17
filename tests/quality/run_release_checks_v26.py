"""Run the preserved tests plus new browser/HTTP compatibility checks.
Accepts source roots extracted from exact ZIPs. No network other than loopback.
"""
import argparse, json, os, platform, subprocess, sys
from pathlib import Path

def main():
    a=argparse.ArgumentParser(description=__doc__)
    a.add_argument('--candidate',type=Path,required=True)
    a.add_argument('--base25',type=Path,required=True)
    a.add_argument('--base24',type=Path,required=True)
    a.add_argument('--legacy11',type=Path,help='Raiz dist/ de Lei Clara 1.1')
    a.add_argument('--output',type=Path,required=True)
    a.add_argument('--matrix',action='store_true',help='Requer Playwright Node, navegadores e axe-core.')
    a.add_argument('--no-browser',action='store_true',help='Só JS, integridade editorial e estática.')
    r=a.parse_args()
    root,out,b25,b24=(x.resolve() for x in (r.candidate,r.output,r.base25,r.base24))
    out.mkdir(parents=True,exist_ok=True)
    here=Path(__file__).resolve().parent
    stats={'build':(root/'sw-version.txt').read_text().splitlines()[0],'python':sys.version.split()[0],
           'system':platform.system(),'cases':[]}
    def run(name,args,*,env=None,cwd=root,timeout=130):
        log=out/(name+'.txt')
        try:
            result=subprocess.run(args,cwd=cwd,env={**os.environ,**(env or {})},timeout=timeout,
                                  capture_output=True,encoding='utf-8',errors='replace')
            code=result.returncode
            captures='\n'.join((result.stdout,result.stderr))
        except subprocess.TimeoutExpired as e:
            code=124
            captures=(e.stdout or b'').decode('utf-8','replace')+'\n'+(e.stderr or b'').decode('utf-8','replace')+f'\nTempo limite: {timeout}s.\n'
        for key,value in [(str(root),'[2.6]'),(str(b25),'[2.5]'),(str(b24),'[2.4]'),(str(here),'[tests/quality]')]:
            captures=captures.replace(key,value)
        log.write_text(captures,encoding='utf-8')
        stats['cases'].append({'name':name,'exit':code,'log':log.name})
        print(('OK' if not code else 'FALHA'),name,flush=True)
    py=sys.executable
    run('node-version',['node','--version'])
    for t in sorted((root/'tests').glob('*.test.js')):
        run(t.stem,['node',str(t.relative_to(root))])
    for t in ['tests/editorial_test.py','tests/editorial_v26_test.py','tests/public_test.py','tests/quality/refs_parity.py']:
        run(Path(t).stem,[py,t])
    run('historical-editorial-v25',[py,'tests/quality/editorial_v25.py',str(b24),'--dist'],cwd=b25)
    run('worker-http-revalidation',[py,str(here/'worker_revalidation_v26.py'),str(b24),str(b25),str(root)])
    run('continuity-v25',[py,'tests/quality/continuity_v22.py',str(b25)])
    if not r.no_browser:
        for t in ['tests/browser_test.py','tests/subpath_test.py','tests/wqf_forms_browser.py',
                  'tests/quality/privacy_v22.py','tests/quality/search_plan_v25_browser.py',
                  'tests/quality/dossier_v25_browser.py','tests/quality/jornadas-v24.py']:
            run(Path(t).stem,[py,t],env={'PORTAL_SEARCH_ENTRY':'1'},timeout=220)
        run('pwa-v25-to-v26',[py,str(here/'pwa_update_v26.py'),str(root)],env={'PORTAL_PREVIOUS_DIST':str(b25/'dist')},timeout=220)
        if r.legacy11:
            run('migration-v11-to-v26',[py,'tests/migration_test.py'],env={'PORTAL_PREVIOUS_DIST':str(r.legacy11.resolve())},timeout=220)
        else:
            stats['cases'].append({'name':'migration-v11-to-v26','exit':None,'reason':'Fixture 1.1 não fornecida'})
    if r.matrix and not r.no_browser:
        for b in ['chromium','firefox','webkit']:
            run('matrix-'+b,['node',str(here/'measure_v26.cjs'),str(root),str(out/b)],env={'QUALITY_BROWSER':b},timeout=240)
    stats['totals']={x:sum(z['exit'] is y if y is None else (z['exit']==y if y==0 else z['exit'] not in (0,None)) for z in stats['cases']) for x,y in [('passed',0),('failed',1),('notRun',None)]}
    (out/'release-checks.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(stats['totals'])
    return bool(stats['totals']['failed'])

if __name__=='__main__':
    raise SystemExit(main())
