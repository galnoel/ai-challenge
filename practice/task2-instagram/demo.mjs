import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {selectStories,modelRequest,modelRows,edit,review,render} from './editorial.mjs';

// Invented reporting and canned model decisions make this run repeatable.
const now = Date.parse('2026-11-30T01:00:00Z');
function item(title,slug,summary,days=1) {
  return {source:'Fictional practice feed',article:{title,link:'https://example.org/' + slug,
    contentSnippet:summary,isoDate:new Date(now-days*86400000).toISOString()}};
}
const a = item('Penghuni rumah susun dapat melihat jadwal bus di halte','bus','Pengelola memasang jadwal bus di halte dekat rumah susun.');
const b = item('Agenda tur apartemen bagi penyewa','tur','Pendaftaran tur apartemen dibuka melalui pengelola.');
const c = item('Perusahaan properti berganti logo','logo','Perusahaan meluncurkan logo baru.');
const raw = [a,b,c,item(a.article.title,'bus?utm_source=weekly',a.article.contentSnippet),
  item('Arsip rumah','lama','Cerita lama.',9),item('Promosi laptop','laptop','Laptop baru.'),
  {source:'Example missing feed',warning:'RSS request failed'}];
const batch = selectStories(raw,{},now);
assert.equal(batch.candidates.length,3);
const decisions = batch.candidates.map(s => ({id:s.id,accept:s.link !== c.article.link,
  angle:'Apa yang bisa dicek saat survei?',audience:'Pencari hunian',reason:'Nilai praktis bagi pembaca'})).reverse();
decisions.find(d => !d.accept).reason = 'Perubahan logo tidak membantu keputusan pencari hunian.';
const envelope = rows => ({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(rows)}]}}]});
assert.equal(modelRequest('editor',batch.candidates).generationConfig.responseSchema.type,'ARRAY');
const chosen = edit(batch,modelRows(envelope(decisions)));
const drafts = chosen.selected.map(s => {
  const isBus = s.link === a.article.link;
  return {id:s.id,hook:isBus ? 'Saat survei rumah, mampir ke halte 🚏' : 'Mau tur apartemen? 🏠',
    body:[s.summary,isBus ? 'Saat survei, cocokkan jadwalnya dengan jam berangkatmu. 🕒' : 'Harga pasti naik 20%. 📈',
      'Simpan pilihan hunianmu di Rumah123 sebelum berkunjung.'].join('\n\n'),
    hashtags:['#properti','#Rumah123','#hunian','#survei','#tipsrumah','#lokasi','#transportasi','#hunianid'],
    image_prompt:'Ilustrasi pembaca yang mencatat saat survei hunian.',evidence:[{claim:s.summary,quote:s.summary}]};
}).reverse();
const result = review(chosen,modelRows(envelope(drafts)));
assert.deepEqual(result.rows.map(r => r.status).sort(),['Held','Ready','Rejected']);
assert.match(result.rows.find(r => r.status === 'Held').reason,/Unsupported number: 20%/);
assert.ok(review(chosen,[]).rows.filter(r => r.retry).length === 2);
assert.ok(edit(batch,[]).rows.every(r => r.retry));
assert.equal(selectStories([a],{[a.article.link]:now},now).candidates.length,0);
assert.match(render({warnings:[],rows:[]},'test','empty')[0].text,/No eligible/);
const dest = new URL('output/',import.meta.url);
mkdirSync(dest,{recursive:true});
for (const file of render(result,'2026-11-30','demo')) writeFileSync(new URL(file.filename,dest),file.text);
console.log('Offline demo passed. 1 ready, 1 held, 1 rejected. See output/digest-2026-11-30-demo.{md,csv}');
