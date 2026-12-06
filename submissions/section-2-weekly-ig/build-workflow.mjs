import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {selectStories,modelRequest,modelRows,edit,review,render} from './editorial.mjs';
import {cover} from './cover.mjs';

const nodes = [], connections = {};
function node(name, type, version, x, y, parameters = {}, options = {}) {
  const hex = createHash('sha256').update(name).digest('hex').slice(0,32);
  nodes.push({id:hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/,'$1-$2-$3-$4-$5'),
    name,type:'n8n-nodes-base.' + type,typeVersion:version,position:[x,y],parameters,...options});
  return name;
}
function wire(source, target, output = 0, input = 0) {
  const outputs = (connections[source] ??= {main:[]}).main;
  (outputs[output] ??= []).push({node:target,type:'main',index:input});
}
function code(name,x,y,helpers,body) {
  return node(name,'code',2,x,y,{jsCode:[...helpers.map(fn => fn.toString()),body].join('\n\n')});
}
function hasItems(name,x,y,field) {
  return node(name,'if',2.2,x,y,{conditions:{
    options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},
    conditions:[{id:'has-items',leftValue:'={{ $json.' + field + '.length }}',rightValue:0,
      operator:{type:'number',operation:'gt'}}],combinator:'and'},options:{}});
}
function gemini(name,x,y) {
  return node(name,'httpRequest',4.2,x,y,{method:'POST',
    url:'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth',
    sendBody:true,specifyBody:'json',jsonBody:'={{ $json.request }}',options:{timeout:90000}},
    {retryOnFail:true,maxTries:2,waitBetweenTries:2000,onError:'continueRegularOutput'});
}
const schedule = node('Monday 08.00 WIB','scheduleTrigger',1.2,0,0,
  {rule:{interval:[{field:'weeks',weeksInterval:1,triggerAtDay:[1],triggerAtHour:8,triggerAtMinute:0}]}});
const manual = node('Run manually','manualTrigger',1,0,200);
const feeds = [
  ['Tempo Bisnis','https://rss.tempo.co/bisnis'],
  ['Detik Properti','https://www.detik.com/properti/rss'],
  ['CNBC Indonesia Market','https://www.cnbcindonesia.com/market/rss'],
];
const merge = node('Collect feeds','merge',3.2,690,140,{mode:'append',numberInputs:3});
for (const [i,[name,url]] of feeds.entries()) {
  node(name,'rssFeedRead',1.1,240,180*i,{url,options:{}},
    {alwaysOutputData:true,onError:'continueRegularOutput',retryOnFail:true,maxTries:2,waitBetweenTries:1500});
  const label = code('Label ' + name,460,180*i,[], [
    'const source = ' + JSON.stringify(name) + ';',
    "return $input.all().map(({json}) => ({json: json.error || !json.title ? {source,warning: json.error ? 'RSS request failed' : 'Empty feed or missing title'} : {source,article:json}}));"
  ].join('\n'));
  wire(manual,name); wire(schedule,name); wire(name,label); wire(label,merge,0,i);
}
const select = code('Select candidates',910,140,[selectStories,modelRequest],[
  "const batch = selectStories($input.all().map(i => i.json), $getWorkflowStaticData('global').seen || {}, Date.now());",
  "return [{json:{...batch,request:modelRequest('editor',batch.candidates)}}];"
].join('\n'));
const any = hasItems('Any candidates?',1130,140,'candidates');
const editor = gemini('Gemini editor',1350,40);
const choose = code('Match editor decisions',1570,40,[modelRows,edit,modelRequest],[
  "const batch = edit($('Select candidates').first().json,modelRows($input.first().json));",
  "return [{json:{...batch,request:modelRequest('writer',batch.selected)}}];"
].join('\n'));
const accepted = hasItems('Any accepted?',1790,40,'selected');
const writer = gemini('Gemini copywriter',2010,-70);
const check = code('Check drafts',2230,-70,[modelRows,review],
  "return [{json:review($('Match editor decisions').first().json,modelRows($input.first().json))}];");
const digest = code('Prepare review files',2470,160,[cover,render],[
  'const batch = $input.first().json;',
  "const stamp = $now.setZone('Asia/Jakarta').toFormat('yyyy-MM-dd');",
  'return render(batch,stamp,$execution.id).map(json => ({json,pairedItem:{item:0}}));'
].join('\n'));
const binary = node('Encode files','convertToFile',1.1,2690,160,{operation:'toText',
  sourceProperty:'text',options:{fileName:'={{ $json.filename }}'}});
const write = node('Save review files','readWriteFile',1,2910,160,{operation:'write',
  fileName:"={{ '/home/node/.n8n-files/' + $binary.data.fileName }}",options:{}});
// Keep the originals alongside the raster copies. No cover items is a valid week.
const artwork = code('Select cover artwork',2690,-90,[],[
  "return $input.all().flatMap(({json}, i) => json.filename.endsWith('.svg')",
  "  ? [{json:{text:json.text,filename:json.filename.slice(0,-4) + '.png'},pairedItem:{item:i}}] : []);"
].join('\n'));
const png = node('Render Instagram PNG','httpRequest',4.2,2910,-90,{method:'POST',
  url:'http://renderer:8080/png',sendBody:true,contentType:'raw',rawContentType:'image/svg+xml',
  body:'={{ $json.text }}',options:{timeout:30000,response:{response:{responseFormat:'file',outputPropertyName:'data'}}}},
  {retryOnFail:true,maxTries:2,waitBetweenTries:1500});
const savePng = node('Save cover PNG','readWriteFile',1,3140,-90,{operation:'write',
  fileName:"={{ '/home/node/.n8n-files/' + $('Select cover artwork').item.json.filename }}",options:{}});
const commit = code('Remember reviewed stories',3370,230,[],[
  "const state = $getWorkflowStaticData('global');",
  'const cutoff = Date.now() - 7 * 86400000;',
  'state.seen = Object.fromEntries(Object.entries(state.seen || {}).filter(([,time]) => time >= cutoff));',
  "const batch = $('Prepare review files').first().json;",
  "const source = $('Check drafts').isExecuted ? $('Check drafts').first().json : ($('Match editor decisions').isExecuted ? $('Match editor decisions').first().json : {rows:[]});",
  "for (const row of source.rows) if (!row.retry) { state.seen[row.link] = row.time; state.seen['title:' + row.titleKey] = row.time; }",
  "return [{json:{digest:batch.filename,files:$input.all().length,reviewed:source.rows.length}}];"
].join('\n'));
wire(merge,select); wire(select,any); wire(any,editor); wire(any,digest,1);
wire(editor,choose); wire(choose,accepted); wire(accepted,writer); wire(accepted,digest,1);
wire(writer,check); wire(check,digest); wire(digest,binary); wire(binary,write); wire(write,commit);
wire(digest,artwork); wire(artwork,png); wire(png,savePng);
const deployment = ['compose.yaml','Dockerfile.renderer','renderer.cjs'].map(name =>
  '### ' + name + '\n\n```\n' + readFileSync(new URL(name,import.meta.url),'utf8').trimEnd() + '\n```');
node('Self-hosting files','stickyNote',1,0,-380,{width:640,height:310,
  content:['## Run this export','Save the three files below together. Run docker compose up --build -d. Import this JSON in n8n and assign the same Header Auth credential (x-goog-api-key) to both Gemini nodes. Manual and weekly triggers use live news.',...deployment].join('\n\n')});
const flow = {name:'Rumah123 weekly Instagram drafts',nodes,connections,active:false,
  settings:{executionOrder:'v1',timezone:'Asia/Jakarta'},pinData:{}};
writeFileSync(new URL('weekly-instagram.workflow.json',import.meta.url),JSON.stringify(flow,null,2) + '\n');
