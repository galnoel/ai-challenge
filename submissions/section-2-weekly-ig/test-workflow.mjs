import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selectStories} from './editorial.mjs';

// Execute the exported Code-node bodies with n8n-shaped inputs. Network, file
// adapters and n8n's expression engine are integration boundaries in this test.
const flow = JSON.parse(readFileSync(new URL('weekly-instagram.workflow.json',import.meta.url)));
const nodes = new Map(flow.nodes.map(n => [n.name,n]));
for (const [from,outputs] of Object.entries(flow.connections)) {
  assert.ok(nodes.has(from));
  for (const edge of outputs.main.flat()) assert.ok(nodes.has(edge.node),edge.node);
}
const state = {}, outputs = new Map();
const runCode = (name,items) => {
  const node = nodes.get(name);
  const fn = new Function('$input','$','$getWorkflowStaticData','$now','$execution',node.parameters.jsCode);
  const itemList = items.map(json => ({json}));
  const get = key => ({first:() => outputs.get(key)[0],isExecuted:outputs.has(key)});
  const out = fn({all:() => itemList,first:() => itemList[0]},get,() => state,
    {setZone:() => ({toFormat:() => '2026-11-30'})},{id:101});
  outputs.set(name,out);
  return out.map(i => i.json);
};
const label = 'Label Detik Properti';
const [failed] = runCode(label,[{error:'Unavailable'}]);
const [empty] = runCode('Select candidates',[failed]);
assert.equal(empty.candidates.length,0);
assert.match(runCode('Prepare review files',[empty])[0].text,/RSS request failed/);
const [article] = runCode(label,[{title:'Jadwal bus dekat rumah',link:'https://example.org/bus',
  isoDate:new Date().toISOString(),contentSnippet:'Jadwal bus tersedia di halte.'}]);
const [batch] = runCode('Select candidates',[article]);
assert.equal(batch.candidates.length,1);
const response = rows => ({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(rows)}]}}]});
const [rejected] = runCode('Match editor decisions',[response([{id:'S1',accept:false,
  reason:'Snippet too thin',angle:'',audience:''}])]);
assert.equal(rejected.selected.length,0);
assert.match(runCode('Prepare review files',[rejected])[0].text,/Rejected \(1\)/);
const [accepted] = runCode('Match editor decisions',[response([{id:'S1',accept:true,
  reason:'Helps renters',angle:'Cek jadwal',audience:'Penyewa'}])]);
assert.equal(accepted.selected.length,1);
const [held] = runCode('Check drafts',[{error:'model returned HTTP 429'}]);
assert.equal(held.rows[0].status,'Held');
const reviewFiles = runCode('Prepare review files',[held]);
assert.equal(reviewFiles.length,2);
runCode('Remember reviewed stories',reviewFiles);
assert.deepEqual(state.seen,{});
outputs.delete('Check drafts');
runCode('Match editor decisions',[response([{id:'S1',accept:false,reason:'Too thin',angle:'',audience:''}])]);
runCode('Remember reviewed stories',reviewFiles);
assert.ok(state.seen['https://example.org/bus']);
assert.equal(runCode('Select candidates',[article])[0].candidates.length,0);
const read = name => JSON.parse(readFileSync(new URL('sample/' + name + '.json',import.meta.url),'utf8'));
const data = read('sources'), editor = read('editor'), writer = read('writer');
const cutoff = Date.parse(data.asOf);
const first = data.articles[0];
const changed = updates => ({source:first.source,article:{...first.article,...updates}});
const edition = selectStories([...data.articles,
  changed({link:first.article.link + '?utm_source=ig#top'}),
  changed({link:first.article.link + '-copy',title:first.article.title.toUpperCase()}),
  changed({title:'Arsip berita rumah',isoDate:'2026-11-20T07:00:00Z'}),
  changed({title:'Berita rumah besok',isoDate:'2026-12-07T07:00:00Z'}),failed],{},cutoff);
assert.equal(edition.candidates.length,3);
assert.equal(edition.warnings.length,1);
outputs.set('Select candidates',[{json:edition}]);
const [missing] = runCode('Match editor decisions',[response([editor[0],editor[0]])]);
assert.ok(missing.rows.every(r => r.status === 'Held' && r.retry));
const [chosen] = runCode('Match editor decisions',[response([...editor].reverse())]);
assert.equal(chosen.selected.length,2);
assert.equal(chosen.rows[0].id,'S3');
const altered = structuredClone(writer);
altered[0].facts[0].sentence += ' Harganya naik 20%.';
altered[1].facts[0].quote = 'Teks yang tidak ada di sumber.';
const [badEvidence] = runCode('Check drafts',[response(altered)]);
assert.match(badEvidence.rows.find(r => r.id === 'S1').reason,/Number missing from its evidence excerpt/);
assert.match(badEvidence.rows.find(r => r.id === 'S1').reason,/Unsupported number: 20%/);
assert.match(badEvidence.rows.find(r => r.id === 'S2').reason,/Evidence excerpt missing from source/);
assert.ok(badEvidence.rows.filter(r => r.status === 'Held').every(r => r.retry));
const failedFiles = runCode('Prepare review files',[badEvidence]);
assert.deepEqual(runCode('Select cover artwork',failedFiles),[]);
runCode('Remember reviewed stories',failedFiles);
assert.equal(selectStories(data.articles,state.seen,cutoff).candidates.length,2);
// A number elsewhere in the same article must not support an unrelated sentence.
const context = structuredClone(chosen);
context.selected[0].summary += ' Sumber terpisah menyebut angka 20% untuk hal lain.';
outputs.set('Match editor decisions',[{json:context}]);
const [wrongQuote] = runCode('Check drafts',[response(altered)]);
const wrongReason = wrongQuote.rows.find(r => r.id === 'S1').reason;
assert.match(wrongReason,/Number missing from its evidence excerpt/);
assert.doesNotMatch(wrongReason,/Unsupported number/);
const premature = structuredClone(writer);
premature[0].facts[1].sentence = 'KPR kelas menengah sudah bisa diajukan.';
const [prematureResult] = runCode('Check drafts',[response(premature)]);
assert.match(prematureResult.rows.find(r => r.id === 'S1').reason,/Proposal described as already in force/);
outputs.set('Match editor decisions',[{json:chosen}]);
const [reviewed] = runCode('Check drafts',[response([...writer].reverse())]);
assert.deepEqual(reviewed.rows.map(r => r.status).sort(),['Ready','Ready','Rejected']);
const files = runCode('Prepare review files',[reviewed]);
const artwork = runCode('Select cover artwork',files);
assert.equal(artwork.length,2);
for (const [i,art] of artwork.entries()) {
  assert.ok(art.text.includes(writer[i].hook));
  assert.match(art.filename,/\.png$/);
  assert.match(art.text,/width="1080" height="1350"/);
}
const rule = nodes.get('Monday 08.00 WIB').parameters.rule.interval[0];
assert.deepEqual([rule.field,rule.weeksInterval,rule.triggerAtDay,rule.triggerAtHour,rule.triggerAtMinute],
  ['weeks',1,[1],8,0]);
assert.equal(flow.settings.timezone,'Asia/Jakarta');
assert.equal(flow.active,false);
console.log('Verified the schedule, feed failures, freshness, duplicates, ID matching, model errors, evidence, retry state and cover outputs.');
