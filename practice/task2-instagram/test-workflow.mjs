import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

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
console.log('Exported workflow checks passed for empty feeds, rejected stories, model errors and seen-story handling.');
