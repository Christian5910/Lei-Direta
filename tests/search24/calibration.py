"""Referência supervisionada simples de escopo. Exclusivamente a regressão conhecida 2.3."""
import json,sys,subprocess
from pathlib import Path
import numpy as np
import sklearn
from sklearn.model_selection import train_test_split
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline

def main(path):
    probe=Path(__file__).with_name('probe_features.cjs')
    b=json.loads(subprocess.check_output(['node',str(probe),path]))
    rows=b.pop('rows')
    index=np.arange(len(rows))
    y=np.array([x['positive'] for x in rows],dtype=bool)
    already=np.array([x['result'] for x in rows],dtype=bool)
    top=np.array([x['baseline_substantive_top5'] for x in rows],dtype=bool)
    X=np.array([x['features'] for x in rows])
    learning,test=train_test_split(index,test_size=.2,stratify=y,random_state=24122026)
    train,calibration=train_test_split(learning,test_size=.25,stratify=y[learning],random_state=24122026)
    m=make_pipeline(StandardScaler(),LogisticRegression(C=1.0,class_weight='balanced',max_iter=1000,random_state=24122026))
    m.fit(X[train],y[train]);prob=m.predict_proba(X)[:,1]
    def metrics(idx,mask):
        yes=idx[y[idx]]; no=idx[~y[idx]]
        return dict(n_pos=len(yes),n_neg=len(no),pos_results=int(mask[yes].sum()),pos_top5=int((mask[yes]&top[yes]).sum()), neg_empty=int((~mask[no]).sum()))
    mb=metrics(calibration,already)
    tt=metrics(test,already)
    grid=np.linspace(0,1,101)
    # Prefer abstaining on negatives without losing >5% of the substantive top-5 from baseline, on calibration only.
    checked=[]
    for t in grid:
        c=metrics(calibration,already&(prob>=t))
        if c['pos_top5']>=.95*mb['pos_top5']:
            checked.append((c['neg_empty'],c['pos_top5'],-t))
    threshold=-max(checked)[2]
    accepted=already&(prob>=threshold)
    report={
        **b,'runtime':dict(python=sys.version.split()[0],numpy=np.__version__,scikit_learn=sklearn.__version__),
        'warnings':[
            'As consultas já eram conhecidas na 2.3; a nova reserva 2.4 não é lida.',
            'Divisão interna estratificada 60/20/20. Não é amostragem de usuários nem julgamentos humanos independentes.',
            'A logística usa sinais do ranking após filtros da 2.3. Não pode trazer de volta casos sem documento antes da filtragem.',
            'Probabilidade calibrada por limiar nesse conjunto não é confiança factual, jurídica ou universal.',
            'Amostra pequena de negativas e gêneros similares entre treino e teste. Não adotado no código público.',
        ],
        'threshold':round(threshold,2),'calibration_baseline':mb,'calibration_logistic':metrics(calibration,accepted),
        'test_baseline':tt,'test_logistic':metrics(test,accepted),
        'coefficients_scaled':m.named_steps['logisticregression'].coef_[0].round(6).tolist(),
        'partitions':{k:[rows[i]['id'] for i in indices] for k,indices in [('train',train),('calibration',calibration),('test',test)]},
        'test_effects_removed_positive':[rows[i]['id'] for i in test if y[i] and already[i] and not accepted[i]],
        'test_effects_removed_negative':[rows[i]['id'] for i in test if not y[i] and already[i] and not accepted[i]],
    }
    print(json.dumps(report,ensure_ascii=False,indent=2))

if __name__=='__main__': main(sys.argv[1])
