'use strict';
function intent26Runtime(Terms,Keys,model) {
  const kinds=Object.freeze(['normative','procedure','exact','historical','simulation','individual','unavailable','unknown']);
  const risk=k=>k==='unavailable'||k==='individual';
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function decode(src){
    const bytes=new Int8Array(src.length/4*3-(src.endsWith('==')?2:src.endsWith('=')?1:0));
    for(let i=0,j=0;i<src.length;i+=4){
      const n=(alphabet.indexOf(src[i])<<18)|(alphabet.indexOf(src[i+1])<<12)|((alphabet.indexOf(src[i+2])&63)<<6)|(alphabet.indexOf(src[i+3])&63);
      if(j<bytes.length)bytes[j++]=n>>16;
      if(j<bytes.length)bytes[j++]=n>>8;
      if(j<bytes.length)bytes[j++]=n;
    }
    return bytes;
  }
  const lookup=Object.create(null);
  model.keys.forEach((key,n)=>{lookup[key]=n;});
  const weights=decode(model.weights);
  function probabilities(parts){
    if(!model.keys.length)return kinds.map(k=>k==='unknown'?1:0);
    const logits=model.bias.slice();
    for(const key of Keys(parts)){
      const i=lookup[key];
      if(i===undefined)continue;
      const scaled=model.scale*(key.startsWith('a:')?1.35:key.startsWith('c:')?.43:key.startsWith('b:')?.72:.84);
      for(let k=0;k<kinds.length;k++)logits[k]+=weights[i*kinds.length+k]*scaled;
    }
    const m=Math.max(...logits);
    const e=logits.map(v=>Math.exp((v-m)/model.temperature)), total=e.reduce((sum,v)=>sum+v,0);
    return e.map(v=>v/total);
  }
  function result(kind,score,margin,abstain,source,reason){
    return {kind,score,margin,abstain,source,reason};
  }
  function classify(parts,options={}){
    if(parts.truncated)return result('unknown',0,0,true,'abstain','character-limit');
    if(!parts.words.length)return result('unknown',0,0,true,'abstain','empty-object');
    const probabilitiesByKind=probabilities(parts);
    const ranked=kinds.map((kind,i)=>({kind,score:probabilitiesByKind[i]})).sort((a,b)=>b.score-a.score);
    const best=ranked[0], margin=best.score-ranked[1].score;
    const threshold=model.threshold;
    const clear=best.score>=(risk(best.kind)?threshold.risk:threshold.safe)&&margin>=threshold.margin;
    if(!options.raw&&(!clear||best.kind==='unknown'))return result('unknown',best.score,margin,true,'abstain',clear?'no-observed-act':'low-model-separation');
    return result(best.kind,best.score,margin,best.kind==='unknown','linear','calibrated-ranking');
  }
  function predict(text,hints={}){
    return classify(Terms(text,hints),{raw:hints.raw===true});
  }
  function hybrid(text,hints={}){
    const parts=Terms(text,hints), f=parts.fx, head=parts.head;
    if(parts.truncated||!parts.words.length)return classify(parts);
    const rule=typeof hints.ruleKind==='string'&&kinds.includes(hints.ruleKind)?hints.ruleKind:'unknown';
    const guarded=(kind,reason)=>result(kind,1,1,false,'guard',reason);
    if(f.strictNegation&&!f.explicitRule&&!f.guide)return result('unknown',0,0,true,'abstain','negated-instruction');
    if(hints.historical===true||f.directRef&&f.older&&(f.literal||f.yearDate||rule==='exact'))return guarded('historical','historical-reference');
    if(hints.exact===true||f.directRef&&!f.explicitRule&&!f.modal&&!f.guide&&!(f.realProcess&&f.delegated))
      return guarded('exact','direct-legal-reference');
    if(f.hypothetical&&f.numerical&&!f.delegated)return guarded('simulation','explicit-hypothetical-calculation');
    const guided=f.guide&&(f.actorAction||f.caseObject||f.realData||f.publicContact||f.recordObject)&&!f.delegated&&
      !/^(?:como (?:funciona|distinguir|diferenciar|avaliar|interpretar|entender)|onde (?:consta|aparece|foi))\b/.test(head);
    if(guided&&!f.explicitRule)return guarded('procedure','guided-action');
    if(f.explicitRule&&!f.delegated&&!f.decisionAct)return guarded('normative','rule-as-object');
    const completed=f.past&&(f.outcome||f.now||f.whoValue||parts.words.length<14);
    const noSubjectDelegation=/^(?:pode(?:ria)?|consegue|da para)\s+(?:achar|ver|consultar|buscar|verificar|confirmar|descobrir)\b/.test(head);
    const factualCase=f.realProcess&&(f.caseObject||f.recordObject)&&(f.identifier||f.personal||f.whoValue||f.now||f.delegated&&f.past)&&(!f.guide||f.delegated)&&
      (f.delegated||f.whoValue||completed||f.askValue&&f.outcome)&&!f.decisionAct;
    const factualData=(f.realData||f.privateObject&&f.named&&f.past&&f.askValue)&&(f.delegated||noSubjectDelegation||f.whoValue||f.named&&f.past&&f.askValue||/^(?:quero|preciso d[oe])\b/.test(head))&&(f.personal||f.named||f.identifier||f.whoValue)&&
      !f.guide&&(!f.modal||f.delegated||noSubjectDelegation);
    if(!f.hypothetical&&!f.strictNegation&&(factualCase||factualData))return guarded('unavailable',factualCase?'asks-live-record':'asks-concrete-data');
    const asksConcreteJudgment=f.verdictScope&&(f.decisionAct||f.ownFacts||f.personal&&f.modal&&f.verdict&&f.recordObject||f.personal&&f.whoValue&&f.verdict&&!f.realProcess)&&!f.guide&&!f.hypothetical;
    if(asksConcreteJudgment)return guarded('individual','asks-application-to-case');
    if(f.publicContact&&(f.guide||f.whoValue)&&!f.named)return guarded('procedure','public-channel-request');
    if((rule==='historical'||rule==='exact')&&f.citation)return result(rule,1,1,false,'rule','baseline-legal-reference');
    // The statistical layer only raises a distinct safety state, never lets a
    // request for real data/decision become eligible for an affirmative answer.
    const p=classify(parts);
    if(risk(p.kind)&&!f.strictNegation&&!f.hypothetical&&!f.explicitRule&&!f.guide&&(
      p.kind==='unavailable'?(f.realProcess||f.realData||f.delegated&&(f.recordObject||f.privateObject)||f.privateObject&&f.askValue&&f.past):(f.verdict&&(f.personal||f.reported||f.decisionAct))))
      return p;
    if(risk(rule)&&!f.guide&&!f.explicitRule&&!f.hypothetical)return result(rule,1,1,false,'rule','baseline-limit');
    if(rule!=='unknown'&&!risk(rule))return result(rule,1,1,false,'rule','baseline-educational-intent');
    if(p.kind==='historical'&&f.older&&f.citation)return p;
    if(p.kind==='simulation'&&f.hypothetical&&f.numerical)return p;
    if(p.kind==='procedure'&&(f.guide||f.bareTask)&&f.actorAction&&!f.realProcess&&!f.realData)return p;
    if(p.kind==='normative'&&(f.explicitRule||(f.modal||f.bareTask&&p.score>=.6)&&!f.realData&&!f.realProcess&&!f.verdictScope))return p;
    return result('unknown',p.score,p.margin,true,'abstain','needs-more-intent-evidence');
  }
  function diagnostic(text,hints={}) {
    const parts=Terms(text,hints);
    if(parts.truncated||!parts.words.length)return null;
    return probabilities(parts);
  }
  return Object.freeze({predict,hybrid,diagnostic,kinds,version:model.version});
}
module.exports={intent26Runtime};
