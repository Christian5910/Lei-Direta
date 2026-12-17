'use strict';
const a=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto');global.window=global;
require('../../data/knowledge.js');require('../../data/guided-units.js');require('../../assets/guided.js');
const units=LeiGuided.units();a.equal(units.length,13);a.equal(new Set(units.map(u=>u.object)).size,5);
for(const u of units){const r=LeiGuided.resolve({...u,intent:'educational',conditions:[]});a.equal(r.state,'educational-reading');a.ok(r.evidence.length&&r.refs.length);a.ok(r.unit.limitations&&r.unit.conditions&&r.unit.exceptions);for(const [i,p] of r.evidence.entries())a.equal(crypto.createHash('sha256').update(p.text).digest('hex'),r.unit.passages[i].sha256);for(const ref of r.refs)a.ok(ref.url.startsWith('https://'));a.equal(LeiGuided.resolve({...u,intent:'educational',conditions:['condição não cadastrada']}).state,'unsupported');for(const [intent,state] of [['factual','unavailable'],['individual','individual']]){const x=LeiGuided.resolve({...u,intent});a.equal(x.state,state);a.equal(x.evidence.length,0);}}
a.equal(LeiGuided.resolve({object:'desconhecido',action:'x',intent:'educational',conditions:[]}).state,'unsupported');
console.log('13 pares, referências, hashes, condições não cobertas, 26 bloqueios de capacidade: OK');
