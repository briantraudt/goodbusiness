import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getInspectionSnapshot } from '../lib/agent-data-preview.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const at = p => resolve(root, p);
const read = p => readFileSync(at(p), 'utf8');
const readJSON = p => JSON.parse(read(p));
const base = 'https://www.goodbusinesshq.com';
const catalog = readJSON('data/agent-data/catalog.json');
const check = process.argv.includes('--check');
const outputs = new Map();
const require = (condition, message) => { if (!condition) throw new Error(message); };
const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const json = value => JSON.stringify(value,null,2)+'\n';
const jsonld = value => JSON.stringify(value).replaceAll('<','\\u003c');
const url = value => { const u = new URL(value); require(u.protocol === 'https:' && !u.username && !u.password, 'Expected public HTTPS URL: '+value); return value; };
const pathFor = d => '/agent-data/'+d.id+'/';
const full = d => base+pathFor(d);
const publicPath = d => 'public'+pathFor(d)+'index.html';
const samplePath = d => 'public/static'+pathFor(d)+'sample.json';
const docs = catalog.datasets.filter(d => d.resource_type === 'dataset');
const research = docs.filter(d => d.access_status === 'external_research');
const preview = docs.filter(d => d.access_status === 'public_preview');
const previewEnum = readJSON('public/static/agent-data/openapi.json').paths['/api/agent-data'].get.parameters.find(p=>p.name==='dataset').schema.enum;
const ids = new Set();
const samples = new Map();
const previewIds = preview.map(d=>d.id).sort();
require(JSON.stringify([...previewEnum].sort())===JSON.stringify(previewIds),'OpenAPI preview enum and registry disagree: verify the public API before advertising it.');
for(const d of catalog.datasets){
  require(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id) && !ids.has(d.id),'Invalid or duplicate dataset ID '+d.id);ids.add(d.id);
  require(['dataset','collection'].includes(d.resource_type),'Invalid resource type: '+d.id);
  require(['public_preview','external_research'].includes(d.access_status),'Unverified dataset cannot be published: '+d.id);
  if(d.resource_type==='collection'){require(d.access_status==='external_research' && d.api===null,'Collections must not promise APIs');continue;}
  require(d.documentation_url===full(d) && d.sample_download_url===full(d)+'sample.json','Invalid canonical/sample URL: '+d.id);
  require(d.title && d.record_grain && d.coverage?.geography && d.coverage?.snapshot && d.source?.publisher && d.source?.url && d.fields?.length && d.use_cases?.length && d.limitations?.length,'Missing dataset metadata: '+d.id);
  url(d.source.url);
  if(d.access_status==='external_research'){
    url(d.source.research_url);url(d.request_url);
    require(d.api===null && d.sample?.mode==='snapshot' && d.sample.retrieved_on && d.sample.temporal_coverage,'Research links and dated sample required; no query API may be advertised: '+d.id);
  } else {
    require(d.api?.url && d.api?.snapshot_url,'Preview API missing: '+d.id);
    url(d.api.url);url(d.api.snapshot_url);
  }
  const sample=d.id==='chicago-food-inspections'?getInspectionSnapshot({limit:5}):readJSON('data/agent-data/samples/'+d.id+'.json');
  require(sample.dataset_id===d.id && sample.data_mode==='snapshot' && sample.count===sample.records.length && sample.count>0 && sample.count<=25,'Invalid historical sample: '+d.id);
  require(sample.source.publisher===d.source.publisher && sample.source.url===d.source.url,'Sample provenance mismatch: '+d.id);
  if(d.sample){require(sample.retrieved_on===d.sample.retrieved_on && sample.count===d.sample.record_count,'Sample date/count mismatch: '+d.id);require(sample.source.research_url===d.source.research_url,'Research source mismatch: '+d.id);}
  const names=d.fields.map(f=>f.name).sort();
  require(new Set(names).size===names.length,'Duplicate fields: '+d.id);
  for(const row of sample.records){
    require(JSON.stringify(Object.keys(row).sort())===JSON.stringify(names),'Sample fields differ from registry: '+d.id);
    for(const f of d.fields){
      const v=row[f.name];const types=f.type.split(' or ');
      require(types.some(t=>t==='null'?v===null:t==='integer'?Number.isInteger(v):t==='number'?typeof v==='number'&&Number.isFinite(v):typeof v===t),'Invalid sample type for '+d.id+'.'+f.name);
    }
  }
  samples.set(d.id,sample);
  outputs.set(samplePath(d),json(sample));
}
const stripEditorial = d => {const {custom_page,...rest}=d;return rest;};
outputs.set('public/static/agent-data/catalog.json',json({...catalog,datasets:catalog.datasets.map(stripEditorial)}));

const headTemplate = read('public/agent-data/chicago-food-inspections/index.html').split('<script type="application/ld+json">')[0];
const chicagoPage=read('public/agent-data/chicago-food-inspections/index.html');
const chicagoGraph=JSON.parse(chicagoPage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const foot=chicagoPage.slice(chicagoPage.indexOf('<footer>'));
const analytics=chicagoPage.match(/<script async src="https:\/\/www.googletagmanager[\s\S]*?<\/script><script>[\s\S]*?<\/script>/)[0];
function datasetSchema(d){
  if(d.custom_page){
    require(d.id==='chicago-food-inspections','Custom pages require explicit schema extraction and validation: '+d.id);
    return chicagoGraph['@graph'].find(x=>x['@type']==='Dataset');
  }
  const sample=samples.get(d.id);
  const ds={'@type':'Dataset','@id':full(d)+'#dataset',name:d.title+' — historical JSON sample',description:'Selected historical '+sample.count+'-record sample. '+d.description+' '+d.limitations[0],url:full(d),identifier:d.id,keywords:d.keywords??[],creator:{'@type':'GovernmentOrganization',name:d.source.publisher},publisher:{'@id':base+'/#organization'},isBasedOn:{'@type':'WebPage',name:d.source.publisher+' source information',url:d.source.url},citation:d.source.research_url??d.source.url,includedInDataCatalog:{'@id':base+'/agent-data/#catalog'},spatialCoverage:{'@type':'Place',name:d.coverage.geography},isAccessibleForFree:true,variableMeasured:d.fields.map(f=>f.name),distribution:[{'@type':'DataDownload',name:'Historical JSON sample',encodingFormat:'application/json',contentUrl:d.sample_download_url}]};
  if(d.sample?.retrieved_on)ds.dateCreated=d.sample.retrieved_on;
  if(/^\d{4}-\d{2}(?:-\d{2})?$/.test(d.sample?.temporal_coverage??''))ds.temporalCoverage=d.sample.temporal_coverage;
  return ds;
}
function page(d){
  const sample=samples.get(d.id), research=d.access_status==='external_research';
  const title=d.title+' | Good Business';
  const description=d.description;
  const schema={'@context':'https://schema.org','@graph':[
    {'@type':'WebPage','@id':full(d)+'#webpage',name:title,description,url:full(d),isPartOf:{'@id':base+'/#website'},publisher:{'@id':base+'/#organization'},mainEntity:{'@id':full(d)+'#dataset'}},
    {'@type':'BreadcrumbList',itemListElement:[['Good Business',base+'/'],['Data catalog',base+'/agent-data/'],[d.title,full(d)]].map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))},
    datasetSchema(d)
  ]};
  let head=headTemplate.replaceAll('Chicago Food Inspection Data API | Good Business',html(title)).replaceAll('Get a source-attributed Chicago food inspection API preview, download historical JSON, and inspect the schema, coverage and limits. No API key required for the preview.',html(description)).replaceAll(base+'/agent-data/chicago-food-inspections/',full(d));
  const sampleLink=pathFor(d)+'sample.json';
  const sourceLink=html(d.source.url);
  const researchLink=html(research?d.source.research_url:d.api.url);
  const ctalabel=research?'Explore on OilData.ai':'Query recent records';
  const access=research?'External research · free historical JSON sample; query API not confirmed':'Public API preview · '+(d.api.auth==='none'?'no API key':'see API authentication');
  const request=html(d.request_url??base+'/contact/?industry='+d.industry);
  const summary=research?'Explore the records in the linked research product. For automated access or larger coverage, request data access.':'Use the documented public preview and check response limitations before integration.';
  return head+'<script type="application/ld+json">'+jsonld(schema)+'</script>'+analytics+'<link rel="stylesheet" href="/dataset.css"><link rel="alternate" type="application/json" title="Historical JSON sample" href="'+sampleLink+'"></head><body><div class="shell"><header class="header"><a href="/" class="brand" aria-label="Good Business home">Good Business<span>.</span></a><nav aria-label="Main navigation"><a href="/agent-data/" aria-current="page">Data catalog</a><a href="/agent-data/openapi.json">API docs</a></nav><a class="contact-icon" href="/contact/" aria-label="Contact Good Business" title="Contact"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.8 6 8.2 6 8.2-6"/></svg></a></header><main id="main" class="dataset-page">\n'+
    '<section class="page-hero"><div><a class="breadcrumb" href="/agent-data/">← Data catalog</a><h1>'+html(d.heading??d.title)+'<span>.</span></h1><p>'+html(description)+'</p><div class="actions"><a class="primary" href="'+sampleLink+'">View sample JSON</a><a class="secondary" href="'+researchLink+'">'+ctalabel+' ↗</a></div></div><aside class="hero-note"><h2>Dataset details</h2><dl class="access-list"><div><dt>Access</dt><dd>'+html(access)+'</dd></div><div><dt>Coverage</dt><dd>'+html(d.coverage.geography)+'</dd></div><div><dt>Record grain</dt><dd>'+html(d.record_grain)+'</dd></div><div><dt>Sample period</dt><dd>'+html(d.coverage.snapshot)+'</dd></div><div><dt>Source</dt><dd><a class="light-link" href="'+sourceLink+'">'+html(d.source.publisher)+' ↗</a></dd></div></dl></aside></section>\n'+
    '<section class="section" aria-labelledby="get-data"><div class="section-heading"><h2 id="get-data">Retrieve the data.</h2><p>'+html(summary)+'</p></div><div class="feature"><div class="feature-main"><p class="status"><i class="dot '+(research?'research':'public')+'"></i> Historical sample · '+sample.count+' records</p><h3>Source-attributed JSON</h3><dl class="fact-list"><div><dt>Dataset ID</dt><dd><code>'+html(d.id)+'</code></dd></div><div><dt>Sample date</dt><dd>'+html(sample.retrieved_on??sample.retrieved_at)+' · historical, not current</dd></div><div><dt>Format</dt><dd>JSON with source, coverage, records and limitations</dd></div><div><dt>API</dt><dd>'+ (research?'No public query API confirmed.':'Bounded public preview. See OpenAPI.') +'</dd></div></dl><div class="button-group"><a class="ink-button" href="'+sampleLink+'">View full JSON</a><a class="plain-link" href="'+researchLink+'">'+ctalabel+'</a><a class="plain-link" href="/agent-data/catalog.json">JSON catalog</a></div></div><div class="code-panel"><div class="code-top"><span>Sample record · exact values</span></div><pre><code>'+html(JSON.stringify(sample.records[0],null,2))+'</code></pre><p>A selected record from the dated sample. Read the source and limitations before use.</p></div></div></section>\n'+
    '<section class="section" aria-labelledby="fields"><div class="section-heading"><h2 id="fields">Record schema.</h2><p>Field definitions for the downloadable sample, not a promise of broader API access.</p></div><dl class="dataset-fields">'+d.fields.map(f=>'<div><dt><code>'+html(f.name)+'</code><small>'+html(f.type)+'</small></dt><dd>'+html(f.description)+'</dd></div>').join('')+'</dl></section>\n'+
    '<section class="section" aria-labelledby="usage"><div class="section-heading"><h2 id="usage">Use the data.</h2></div><div class="steps">'+d.use_cases.map(c=>'<article><p>'+html(c)+'</p></article>').join('')+'</div></section>\n'+
    '<section class="section" aria-labelledby="limits"><div class="section-heading"><h2 id="limits">Coverage &amp; limitations.</h2><p>For trustworthy results, use source identifiers and distinguish the reporting date from the sample capture date.</p></div><ul class="dataset-limits">'+d.limitations.map(l=>'<li>'+html(l)+'</li>').join('')+'</ul></section>\n'+
    '<section class="closing"><div><h2>Need programmatic access?</h2><p>Tell us the record types, geography, freshness and volume your software requires.</p></div><a class="primary" href="'+request+'">Request data access</a></section></main>'+foot+'\n';
}
for(const d of docs){
  if(d.custom_page){require(existsSync(at(publicPath(d))),'Custom dataset page missing');continue;}
  outputs.set(publicPath(d),page(d));
}
function block(text, name, contents) {
  const open='<!-- BEGIN GENERATED '+name+' -->', close='<!-- END GENERATED '+name+' -->';
  require(text.includes(open)&&text.includes(close),'Missing generated block '+name);
  return text.slice(0,text.indexOf(open)+open.length)+contents+text.slice(text.indexOf(close));
}
let catalogPage=read('public/agent-data/index.html');
const cg=JSON.parse(catalogPage.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
cg['@graph'].find(e=>e['@type']==='DataCatalog').dataset=docs.map(d=>{const ds=datasetSchema(d);return {'@type':'Dataset','@id':ds['@id'],name:ds.name,description:ds.description,url:ds.url};});
catalogPage=catalogPage.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/,'<script type="application/ld+json">'+jsonld(cg)+'</script>');
catalogPage=block(catalogPage,'COUNT',docs.length+' documented datasets. '+preview.length+' confirmed public API preview'+(preview.length===1?'':'s')+'; '+research.length+' linked research datasets with historical JSON samples.');
catalogPage=block(catalogPage,'PREVIEW','\n'+preview.filter(d=>!d.custom_page).map(d=>'<article class="feature compact"><div class="feature-main"><p class="status"><i class="dot public"></i>Public API preview</p><h3><a href="'+pathFor(d)+'">'+html(d.title)+'</a></h3><p>'+html(d.description)+'</p><div class="button-group"><a class="ink-button" href="'+pathFor(d)+'">Dataset details &amp; fields</a><a class="plain-link" href="'+pathFor(d)+'sample.json">View historical JSON</a><a class="plain-link" href="'+html(d.api.url)+'">Query recent records</a></div></div><div class="fact-side"><strong>Record grain</strong><p>'+html(d.record_grain)+'</p><strong>Coverage</strong><p>'+html(d.coverage.geography)+'</p></div></article>').join('\n')+'\n');
catalogPage=block(catalogPage,'RESEARCH','\n<div class="dataset-list"><div class="dataset-list-head"><div><p class="status"><i class="dot research"></i> External research · Texas</p><h3>Oil &amp; gas data</h3></div><a class="plain-link" href="https://oildata.ai/research">Explore OilData.ai ↗</a></div>'+research.map(d=>'<article class="dataset-list-row"><div><h4><a href="'+pathFor(d)+'">'+html(d.title)+'</a></h4><p>'+html(d.record_grain)+'</p></div><span class="dataset-access">Historical sample</span><a class="plain-link dataset-json" href="'+pathFor(d)+'sample.json">JSON sample ↗</a><a class="dataset-arrow" href="'+pathFor(d)+'" aria-label="Explore '+html(d.title)+'">→</a></article>').join('')+'<div class="dataset-list-tail">Research available on OilData.ai. Public Agent Data query APIs are not confirmed for these entries. <a class="plain-link" href="/contact/?industry=energy">Request energy data</a></div></div>\n');
outputs.set('public/agent-data/index.html',catalogPage);
let llms=read('public/static/llms.txt');
llms=block(llms,'PREVIEW','\n'+preview.filter(d=>!d.custom_page).map(d=>'- ['+d.title+']('+d.documentation_url+'): '+d.record_grain+'. [Historical JSON]('+d.sample_download_url+'). [Bounded API]('+d.api.url+'). Dataset ID: `'+d.id+'`. See dataset documentation for limits.').join('\n')+'\n');
llms=block(llms,'RESEARCH','\n## Texas oil and gas data — external research, dated downloadable samples\n\nEach linked research dataset has a selected historical JSON sample, field definitions, source provenance and access limits. No public query API is confirmed for these resources.\n\n'+research.map(d=>'- ['+d.title+']('+d.documentation_url+'): '+d.record_grain+'; '+d.coverage.snapshot+'. [Historical JSON]('+d.sample_download_url+'). [Research]('+d.source.research_url+'). Dataset ID: `'+d.id+'`.').join('\n')+'\n');
outputs.set('public/static/llms.txt',llms);
let sitemap=read('public/static/sitemap.xml');
sitemap=block(sitemap,'DATASETS','\n'+docs.map(d=>'  <url><loc>'+full(d)+'</loc></url>').join('\n')+'\n  ');
outputs.set('public/static/sitemap.xml',sitemap);
// A stale generated directory requires explicit review, rather than silently leaving indexable ghost pages.
for(const dir of readdirSync(at('public/agent-data'),{withFileTypes:true})){
  if(dir.isDirectory()&&existsSync(at('public/agent-data/'+dir.name+'/index.html')))require(docs.some(d=>d.id===dir.name),'Retired or unregistered dataset page requires review: '+dir.name);
}
for(const [p,content] of outputs){
  if(check){require(existsSync(at(p))&&read(p)===content,'Generated output stale: '+p+'. Run npm run datasets:publish.');}
  else {mkdirSync(dirname(at(p)),{recursive:true});writeFileSync(at(p),content);}
}
console.log((check?'Verified ':'Published ')+docs.length+' dataset pages and samples ('+preview.length+' public API preview, '+research.length+' external research).');
