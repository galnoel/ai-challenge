import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { once } from 'node:events';
import { selectStories, modelRequest, edit, review, render } from './editorial.mjs';

const file = path => new URL(path,import.meta.url);
const read = name => JSON.parse(readFileSync(file('sample/' + name + '.json'),'utf8'));
const data = read('sources');
const batch = selectStories(data.articles,{},Date.parse(data.asOf));
const chosen = edit(batch,read('editor'));
const result = review(chosen,read('writer'));
const ready = result.rows.filter(r => r.status === 'Ready');
assert.equal(ready.length,2);
assert.equal(result.rows.filter(r => r.status === 'Rejected').length,1);
const day = data.asOf.slice(0,10);
mkdirSync(file('sample/output/'),{recursive:true});
const files = render(result,day,'edition');
for (const output of files) {
  writeFileSync(file('sample/output/' + output.filename),output.text);
}
if (process.argv.includes('--png')) {
  const {createRenderer} = await import('./renderer.cjs');
  const server = createRenderer().listen(0,'127.0.0.1');
  try {
    await once(server,'listening');
    for (const svg of files.filter(f => f.filename.endsWith('.svg'))) {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/png',{
        method:'POST',headers:{'Content-Type':'image/svg+xml'},body:svg.text
      });
      assert.equal(response.status,200);
      const png = Buffer.from(await response.arrayBuffer());
      assert.equal(png.subarray(1,4).toString(),'PNG');
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1350]);
      writeFileSync(file('sample/output/' + svg.filename.replace(/\.svg$/,'.png')),png);
    }
    console.log('Rendered both 1080 × 1350 PNGs through the workflow’s HTTP renderer.');
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

const formPosts = ready.map((r,i) => {
  const date = new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'long'}).format(r.time);
  const artwork = files.find(f => f.filename.endsWith('-' + r.id + '.svg'));
  return ['POST ' + (i + 1),r.post,'Sumber: ' + r.source + ', ' + date + '\n' + r.link,
    'Teks alternatif gambar: ' + artwork.alt].join('\n\n');
}).join('\n\n──────────\n\n');
writeFileSync(file('01-generated-posts.txt'),formPosts + '\n');
const promptBlock = (label,request) => [
  label + ' — SYSTEM',request.systemInstruction.parts[0].text,
  label + ' — USER (exact sample input)',request.contents[0].parts[0].text,
  label + ' — RESPONSE SCHEMA',JSON.stringify(request.generationConfig.responseSchema),
].join('\n\n');
const explanation = readFileSync(file('build-notes.txt'),'utf8').trim();
writeFileSync(file('03-prompts-and-ai-usage.txt'),[
  explanation,promptBlock('NEWS EDITOR',modelRequest('editor',batch.candidates)),
  promptBlock('COPYWRITER',modelRequest('writer',chosen.selected))
].join('\n\n') + '\n');
console.log('Edition ' + day + ': ' + ready.length + ' ready for review, 1 rejected. Wrote captions, prompts, digest, CSV and SVG covers.');
