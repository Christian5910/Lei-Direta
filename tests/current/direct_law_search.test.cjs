const assert=require('node:assert/strict'),{find,direct}=require('../../assets/law-finder.js');
for(const [q,id] of Object.entries({'LGPD':'lgpd','13.709/2018':'lgpd','13709':'lgpd','Lei 9.609/1998':'soft','9609':'soft','Lei Felca':'ecad','ECA Digital':'ecad','ECA':'eca','12.880/2026':'eca_decreto','LAI':'lai','CDC':'cdc','LPI':'pi'})){assert.equal(direct(q),true,q);assert.equal(find(q)[0]?.id,'legislacao/'+id,q);}
for(const q of ['lei','xyz123xyz','como registrar uma marca?'])assert.equal(direct(q),false,q);
assert.deepEqual(find('lei'),[]);console.log('OK: 12 identificadores diretos, incluindo Lei Felca; perguntas abertas continuam no motor local.');
