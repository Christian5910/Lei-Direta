"""2.6: verify editorial parity including the intentional compact-reference extension."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parents[1]
data = root / "data"
current = json.loads((data / "knowledge.json").read_text(encoding="utf-8"))
current["sources"].update(json.loads((data / "tariff-sources.json").read_text(encoding="utf-8")))
mirror = (data / "knowledge.js").read_text(encoding="utf-8")
assert mirror.startswith("window.KNOWLEDGE=") and mirror.endswith(";")
derived=json.loads(mirror[len("window.KNOWLEDGE="):-1])
laws=json.loads((data/"laws.json").read_text(encoding="utf-8"))
assert derived.pop("localArticles")=={key:list(articles) for key, articles in laws.items()}
assert derived.pop("sourceReview")==json.loads((data/"source-review.json").read_text())
assert derived.pop("tariffs")==json.loads((data/"tariffs.json").read_text())
review = json.loads((data/'legal-device-review.json').read_text(encoding='utf-8'))
restricted_flags={"vetado", "revogado", "historico", "vacatio_legis"}
restricted=sorted(f"{law}/{key}" for law,items in review['devices'].items() for key,item in items.items()
                  if item.get('restrictAffirmative') or item['temporalState'] in restricted_flags)
assert {"eca/247","eca/254"} <= set(restricted)
assert derived.pop('restrictedAffirmative') == restricted
assert derived==current
compact_text=(data/"knowledge-compact.js").read_text(encoding="utf-8")
compact=json.loads(compact_text[len("window.KNOWLEDGE="):-1])
assert compact['restrictedAffirmative']==restricted
assert compact['sources']==current['sources'] and compact['localArticles']=={key:list(articles) for key,articles in laws.items()}
assert compact["tariffs"]==json.loads((data/"tariffs.json").read_text())
assert compact['pages']==[
    {'id':p['id'],'title':p['title'],'sections':[
        {'id':o['id'],'title':o['title'],'refs':o.get('refs',[])[:4]} for o in p['sections']
    ]} for p in current['pages']
], 'cada referência baixa precisa ser um recorte exato do objeto de origem'


assert len({p["id"] for p in current["pages"]}) == len(current["pages"])
known = {
    "lgpd": "conceitos alcance principios retencao direitos peticao agentes criancas cookies seguranca transferencia sancoes base-legal registro-operacoes encarregado",
    "direitos-autorais": "obras autoria uso vigencia registro violacao licencas catalogo contratos",
    "patentes": "definicao requisitos procedimento vigencia licenca divulgacao exame-anuidades",
    "marcas": "marca registro vigencia desenho nulidade busca-classificacao",
    "software": "protecao titularidade licencas registro violacao versoes licenca-contrato",
    "internet": "marco acesso infancia integracoes registros decretos-marco prazo-lai",
    "procedimentos": "preparar custos acompanhar defesa consumo-online contratos-tecnologia",
    "responsabilidade": "tipos lgpd autor industrial dano-civil"
}
sections = {f"{p['id']}/{s['id']}":s for p in current["pages"] for s in p["sections"]}
assert len(sections)==sum(len(p["sections"]) for p in current["pages"]), "duplicate section"
for page, ids in known.items():
    assert {f"{page}/{x}" for x in ids.split()} <= sections.keys(), page
for label, s in list(sections.items()) + [(x["term"],x) for x in current["glossary"]]:
    assert s["refs"], label
    for r in s["refs"]:
        assert r["source"] in current["sources"], (label,r)
        assert r["article"]=="" or re.fullmatch(r"[0-9]+(?:-[A-Za-z])?",r["article"]), (label,r)
for id, src in current["sources"].items():
    assert urlsplit(src["url"]).scheme=="https", id
    for field in ("url","article_url"):
        if field in src:
            host=urlsplit(src[field]).hostname or ""
            assert host.endswith((".gov.br",".jus.br",".leg.br")), (id,field,host)
    assert src["status"].strip(), id
assert "não é norma" in current["sources"]["anpd_minuta_dosi"]["status"]
assert "precedente" in current["sources"]["mci_stf"]["status"]
index = (data/"search.js").read_text(encoding="utf-8")
assert index.startswith("window.SEARCH_INDEX=") and index.endswith(";")
records=json.loads(index[len("window.SEARCH_INDEX="):-1])["records"]
ids={r["id"] for r in records}
assert len(ids)==len(records)
assert sections.keys()<=ids and "ferramentas/acervo" in ids
assert len(sections) >= 68 and len(current["pages"]) == 8
for id, s in sections.items():
    assert len(s["summary"].split()) >= 11, id
    assert len(s["detail"].split()) >= 65 and "\n\n" in s["detail"], id
    assert len(s["example"].split()) >= 12, id
    assert set(s["related"]) <= sections.keys() and id not in s["related"], id
    assert not (set("—–") & set(s["summary"]+s["detail"]+s["example"])), id
for i, g in enumerate(current["glossary"]):
    assert g["related"] in sections, g["term"]
    alias = g.get("redirect")
    if alias is not None:
        assert 0 <= alias < len(current["glossary"]) and alias != i
        assert "redirect" not in current["glossary"][alias] and "glossario/"+str(i) not in ids
    else:
        assert "glossario/"+str(i) in ids
assert len({g["term"] for g in current["glossary"] if "redirect" not in g}) == sum("redirect" not in g for g in current["glossary"])

for key, points in current["checkpoints"].items():
    for art, (summary, target) in points.items():
        assert key in current["sources"] and art in laws[key] and target in sections and summary, (key,art)
for key in sections:
    assert (root/"temas"/key/"index.html").is_file(),key
assert not any("VETADO" in row["text"] for row in laws["lgpd"]["5"])
assert laws["lgpd"]["57"]==[{"text":"Art. 57. (VETADO).","historical":False}]
assert "marcas/indicacoes-geograficas" in sections
assert next(r["article"] for r in sections["lgpd/encarregado"]["refs"] if r["source"]=="lgpd_15352")=="1"
assert len(current["pages"])==8
assert current["edition"]["author"]=="Christian de Oliveira Rodrigues" and current["edition"]["year"]==2026
print(f"OK: {len(sections)} seções, {len(current['sources'])} fontes, {len(records)} registros de busca e todas as 62 âncoras da v1.0 presentes.")
