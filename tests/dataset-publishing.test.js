import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const parse=p=>JSON.parse(read(p));
const registry=parse('data/agent-data/catalog.json');
const catalog=parse('public/static/agent-data/catalog.json');
const base='https://www.goodbusinesshq.com';
const datasets=catalog.datasets.filter(d=>d.resource_type==='dataset');
const graph=p=>JSON.parse(read(p).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
test('registry generates deterministic, checked-in dataset discovery surfaces',()=>{
  const res=spawnSync(process.execPath,['scripts/publish-agent-data.mjs','--check'],{cwd:new URL('../',import.meta.url),encoding:'utf8'});
  assert.equal(res.status,0,res.stderr);
  assert.equal(datasets.length,6);
  assert.deepEqual(catalog.datasets.map(d=>d.id),registry.datasets.map(d=>d.id));
  assert.equal(catalog.datasets.filter(d=>d.access_status==='public_preview').length,1);
  assert.equal(catalog.datasets.filter(d=>d.resource_type==='collection').length,1);
});
test('all published datasets have crawlable canonical pages and linked samples, exact schema, provenance and limitations',()=>{
  const sitemap=read('public/static/sitemap.xml'),llms=read('public/static/llms.txt'),catalogPage=read('public/agent-data/index.html');
  const schemaCatalog=graph('public/agent-data/index.html').find(x=>x['@type']==='DataCatalog');
  assert.equal(schemaCatalog.dataset.length,datasets.length);
  for(const d of datasets){
    const path='/agent-data/'+d.id+'/';
    const html=read('public'+path+'index.html');
    const sample=parse('public/static'+path+'sample.json');
    const schema=graph('public'+path+'index.html').find(x=>x['@type']==='Dataset');
    assert.equal(d.documentation_url,base+path);
    assert.equal(d.sample_download_url,base+path+'sample.json');
    assert.equal(schema.url,d.documentation_url);
    assert.equal(schema.distribution[0].contentUrl,d.sample_download_url);
    assert.ok(schemaCatalog.dataset.some(e=>e['@id']===schema['@id']));
    assert.match(html,/name="robots" content="index,follow"/);
    assert.equal((html.match(/<h1\b/g)||[]).length,1);
    assert.ok(html.includes('rel="canonical" href="'+d.documentation_url+'"'));
    assert.ok(html.includes('href="'+path+'sample.json"'));
    assert.ok(catalogPage.includes('href="'+path+'"'));
    assert.ok(sitemap.includes('<loc>'+d.documentation_url+'</loc>'));
    assert.ok(llms.includes(d.documentation_url));
    assert.ok(llms.includes(d.sample_download_url));
    assert.equal(sample.data_mode,'snapshot');
    assert.equal(sample.count,sample.records.length);
    assert.equal(sample.source.publisher,d.source.publisher);
    assert.equal(sample.source.url,d.source.url);
    for(const row of sample.records)assert.deepEqual(Object.keys(row).sort(),d.fields.map(f=>f.name).sort());
    if(d.access_status==='external_research'){
      assert.equal(d.api,null);
      assert.equal(sample.retrieved_on,'2026-12-21');
      assert.equal(sample.count,2);
      assert.match(html,/No public query API confirmed/);
      assert.ok(html.includes('href="'+d.source.research_url+'"'));
      assert.ok(html.includes('href="'+d.source.url+'"'));
      assert.ok(sample.limitations.some(l=>l.includes('not a complete dataset or a live feed')));
      assert.deepEqual(sample,parse('data/agent-data/samples/'+d.id+'.json'));
    }
  }
});
test('Texas sample preserves reporting grain, missing values and string identifiers',()=>{
  const prod=parse('public/static/agent-data/texas-oil-gas-production/sample.json');
  assert.equal(prod.records[0].reporting_level,'Oil lease');
  assert.equal(prod.records[1].reporting_level,'Gas well');
  assert.equal(prod.records[1].total_gas_mcf,23576);
  assert.equal(prod.records[0].district,'08');
  const wells=parse('public/static/agent-data/texas-oil-gas-wells/sample.json');
  assert.equal(wells.records[1].operator_name,null);
  const permit=parse('public/static/agent-data/texas-drilling-permits/sample.json');
  assert.equal(permit.records[0].permit_number,'0920918');
  const lease=parse('public/static/agent-data/texas-oil-gas-leases/sample.json');
  assert.equal(lease.records[1].lease_number,'03137');
});
