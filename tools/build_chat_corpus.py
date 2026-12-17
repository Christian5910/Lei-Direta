"""Derive private retrieval summaries from the existing editorial corpus; no network."""
import json, re, hashlib
from pathlib import Path
R=Path(__file__).resolve().parents[1]
K=json.loads((R/'data/knowledge.json').read_text(encoding='utf8'))
PROFILES=json.loads((R/'data/law-editorial.json').read_text(encoding='utf8'))
NOTES=json.loads((R/'data/law-notes.json').read_text(encoding='utf8'))
VARIANTS={'lgpd_camara':'lgpd','autor_camara':'autor','soft_camara':'soft','pi_camara':'pi','of_ecad_24':'ecad','of_eca_24':'eca','of_mci_24':'mci','of_lai_24':'lai','of_hd_24':'hd','of_ec115_24':'ec115','of_cdc_24':'cdc','of_loja_24':'loja','cp_senado_lei':'cp','anpd_dosi_mj':'dosi'}
S=K['sources']; out=R/'backend/corpus';out.mkdir(parents=True,exist_ok=True)
records=[]
def add(key,title,summary,keywords,route,refs,related_tools=(),parent='',index_summary=None):
    name=key.replace('/','--')+'.txt'
    sources=[]
    for r in refs:
        source=S.get(r['source'])
        if source and {'title':source['title'],'url':source['url'],'article':r.get('article',''),'locator':r.get('locator','')} not in sources:
            sources.append({'title':source['title'],'url':source['url'],'article':r.get('article',''),'locator':r.get('locator','')})
    text=f'{title}\n{summary}\n\nReferências cadastradas (não confirmam vigência):\n'+'\n'.join(f"{s['title']} | art. {s['article']} {s['locator']} | {s['url']}" for s in sources)+'\nRevisão jurídica independente pendente. Não atribua extrapolações ao conteúdo do acervo.'
    (out/name).write_text(text,encoding='utf8',newline='\n')
    records.append(dict(id=key,title=title,file=name,keywords=keywords,summary=(summary if index_summary is None else index_summary)[:700],route=route,sources=sources,tools=list(related_tools),parent=parent,sha256=hashlib.sha256((out/name).read_bytes()).hexdigest()))
T={'lgpd':['mapa-dados','casos','multas'],'direitos-autorais':['acervo','prazos','violacao'],'software':['prazos','acervo','casos'],'marcas':['custos','prazos','comparar'],'patentes':['prazos','custos','comparar'],'internet':['mapa-dados','casos'],'procedimentos':['custos','casos'],'responsabilidade':['multas','violacao']}
for p in K['pages']:
    for s in p['sections']:
        key=p['id']+'/'+s['id']; refs=s['refs']+[r for b in s.get('blocks',[]) for r in b['refs']]
        terms=[g['term']+': '+g['definition'] for g in K['glossary'] if g.get('related')==key and 'redirect' not in g]
        text=s['summary']+'\nExemplo: '+s['example']+'\n'+('\nTermos: '+'\n'.join(terms) if terms else '')+'\n'+ ('\n'.join(s.get('steps',[])))+'\n'+s['detail']
        add(key,s['title'],text,p['title']+' '+s.get('aliases',''),f'temas/{key}/index.html',refs,T.get(p['id'],[]),p['id'])
    add('capitulo/'+p['id'],p['title'],p['description']+'\n'+'\n'.join(s['title']+': '+s['summary'] for s in p['sections']),p['title'],f"temas/{p['id']}/index.html",[r for s in p['sections'] for r in s['refs']],T.get(p['id'],[]))
for sid,source in S.items():
    route=f'legislacao/{sid}/index.html'
    if not (R/route).is_file():continue
    linked=[(p,s) for p in K['pages'] for s in p['sections'] if any(r['source']==sid for r in s['refs']+[r for b in s.get('blocks',[]) for r in b['refs']])]
    text=source['status']+'\n'+ ('\n'.join(s['title']+': '+s['summary'] for p,s in linked) if linked else 'Não há explicação específica no acervo. Consulte a fonte oficial.')
    index_summary=text; canonical=VARIANTS.get(sid,sid); profile=PROFILES.get(canonical); note=NOTES.get(canonical); refs=[{'source':sid,'article':''}]; keys=source['title']; related_tools={t for p,s in linked for t in T.get(p['id'],[])}
    if note:
        text=note['title']+'\n'+note['text']+'\nNorma relacionada: '+S[note['related']]['title']+' | /legislacao/'+note['related']+'/index.html\n'+text
        refs.append({'source':note['related'],'article':''})
    if profile:
        points=profile['points'];refs += [{'source':canonical,'article':n} for point in points for n in point['articles'] if n]
        related_tools.update(t for point in points for t in T.get(point['topic'].split('/')[0],[]))
        text=profile['summary']+'\n'+'\n'.join(point['title']+': '+point['text'] for point in points)+'\nExemplo de estudo: '+profile['example']+'\nLimites: '+profile['limit']+'\n'+profile['review']+' Data do recorte: '+profile['checked']+'\n\n'+text
        for relation in profile.get('relations',[]):
            rid=relation['source']
            if rid in S:
                refs.append({'source':rid,'article':''})
                text+='\nNorma relacionada: '+S[rid]['title']+' — '+relation['reason']+' | /legislacao/'+rid+'/index.html'
        for event in profile.get('timeline',[]):text+='\n'+event['date']+' — '+event['text']+' '+(event.get('url') or S.get(event.get('source'),{}).get('url',''))
    if canonical!=sid:refs=[{'source':sid,'article':''}]
    add('legislacao/'+sid,source['title'],text,keys,route,refs,sorted(related_tools),index_summary=index_summary)
for id,title,desc in [('casos','Estudo de casos e projetos','Organize um projeto fictício e seus ativos.'),('comparar','Comparar modalidades','Compare marca, obra, software e patente.'),('multas','Multas, penas e indenizações','Calcule hipóteses de estudo; não prevê sanção real.'),('prazos','Prazos e vigência','Compare datas de referência; verifique as condições na lei.'),('custos','Custos e retribuições','Some valores fornecidos pelo visitante; consulte tabelas oficiais.'),('violacao','Possível violação de direitos','Organize documentos e leituras.'),('acervo','Inventário de arquivos e fontes','Registre link, incorporação, cópia e licença.'),('mapa-dados','Mapa de dados pessoais','Organize finalidade, tratamento e retenção.')]:
    add('ferramentas/'+id,title,desc,title,f'ferramentas/{id}/index.html',[],[id])
for f in out.glob('*.txt'):
    if f.name not in {x['file'] for x in records}:f.unlink()
(out/'index.json').write_text(json.dumps(records,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
print('Corpus privado:',len(records),'unidades TXT')
