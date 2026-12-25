import {it,expect} from 'vitest';
import {getDb} from '../server/db/database.ts';
import {mayTransfer} from '../server/security/consent.ts';
import {normalizeAndValidateArchivePath} from '../server/security/archiveSecurity.ts';
import {deadline,validateReview} from '../server/ai/geminiService.ts';
import {recoverInterruptedRunsOnStartup,cancelAnalysisRun} from '../server/jobs/jobOrchestrator.ts';
import type {EvidenceRecord} from '../shared/contracts.ts';

function setup(){
 const db=getDb(':memory:');
 db.exec(`INSERT INTO projects(id,name,original_filename,archive_size_bytes,fingerprint_sha256,cloud_ai_authorized,created_at,updated_at) VALUES('p','fixture','x.zip',10,'x',1,'now','now');
 INSERT INTO snapshots(id,project_id,storage_rel_path,fingerprint_sha256,created_at) VALUES('s','p','x','x','now');
 INSERT INTO authorizations(id,project_id,snapshot_id,scope_archive_inspection,scope_static_analysis,scope_cloud_ai,provider_name,authorized_at)
 VALUES('a','p','s',1,1,1,'gemini','now');
 INSERT INTO analysis_runs(id,project_id,snapshot_id,status,selected_model,created_at) VALUES('r','p','s','INDEXING','','now')`);
 return db;
}
it('scopes consent to the approved snapshot, project, provider and revocation',()=>{
 const db=setup();
 expect(mayTransfer(db,'p','s')).toBe(true);
 expect(mayTransfer(db,'p','other')).toBe(false);
 expect(mayTransfer(db,'other','s')).toBe(false);
 db.exec("update authorizations set provider_name='different'");
 expect(mayTransfer(db,'p','s')).toBe(false);
 db.exec("update authorizations set provider_name='gemini',revoked_at=CURRENT_TIMESTAMP");
 expect(mayTransfer(db,'p','s')).toBe(false);
 db.close();
});
it('preserves stopped jobs and interrupts only active jobs on startup',()=>{
 const db=setup();
 const status=()=>db.prepare('select status from analysis_runs').get()?.status;
 recoverInterruptedRunsOnStartup(db);
 expect(status()).toBe('INTERRUPTED');
 db.exec("update analysis_runs set status='QUEUED'");
 cancelAnalysisRun(db,'r');
 recoverInterruptedRunsOnStartup(db);
 expect(status()).toBe('CANCELED');
 db.close();
});
it.each(['dir/CON.txt','dir/x:stream','file.','foo/NUL','a/dir '])('rejects ambiguous archive path %s',p=>{
 expect(()=>normalizeAndValidateArchivePath(p)).toThrow();
});
it('propagates deadline to the request signal',async()=>{
 const signal=deadline(10);
 await new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}));
 expect(signal.reason.name).toBe('TimeoutError');
});
it('propagates user cancellation',()=>{
 const ctrl=new AbortController();const signal=deadline(3000,ctrl.signal);ctrl.abort();
 expect(signal.aborted).toBe(true);
});
it('rejects unsupported review quotes and out-of-order evidence ranges',()=>{
 const ev={id:'a',filePath:'app.ts',startLine:1,endLine:2,excerpt:'export const x=1'} as EvidenceRecord;
 const row={role:'root cause',evidenceId:'a',quote:'const x',recommendation:'Verify x'};
 expect(validateReview([row],[ev])[0]).toContain('app.ts:1-2');
 expect(()=>validateReview([{...row,quote:'missing'}],[ev])).toThrow();
 expect(()=>validateReview([row],[{...ev,startLine:3}])).toThrow();
});
import {buildArchitectureGraph} from '../server/analysis/architectureMapper.ts';
import {detectProjectTechnologies} from '../server/analysis/frameworkDetector.ts';
import {analyzeSingleFile} from '../server/analysis/fileIntelligence.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
it('maps Python local imports while keeping compiler support unverified',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aegis-python-'));
 try{
 const files={'app.py':'from service import load','service.py':'def load(): pass','requirements.txt':'fastapi'};
 const parsed=Object.entries(files).map(([name,content])=>{
   const target=path.join(dir,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);
   return analyzeSingleFile(name,target,content.length,'fixture');
 });
 const detection=detectProjectTechnologies(dir,Object.keys(files));
 expect(detection.technologies.some(t=>t.name==='FastAPI' && !t.parserSupported)).toBe(true);
 expect(buildArchitectureGraph('s',parsed,new Map()).edges.some(e=>e.targetPath==='service.py' && e.certainty==='Inferred')).toBe(true);
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
it('resolves 2499 literal module links in a synthetic graph',()=>{
 const files=Array.from({length:2500},(_,i)=>({relativePath:i+'.ts',imports:i?['./'+(i-1)]:[],dynamicImports:[],routes:[],apiCalls:[],language:'TypeScript'}));
 const graph=buildArchitectureGraph('s',files as unknown as ReturnType<typeof analyzeSingleFile>[],new Map());
 expect(graph.edges).toHaveLength(2499);
 expect(graph.brokenImports).toHaveLength(0);
});

import {investigateExistingIssues} from '../server/analysis/issueInvestigator.ts';
function inspectFixture(files:Record<string,string>){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aegis-structure-'));
 try{
   const parsed=Object.entries(files).map(([name,content])=>{
    const target=path.join(dir,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,content);
    return analyzeSingleFile(name,target,Buffer.byteLength(content),'fixture');
   });
   const detection=detectProjectTechnologies(dir,Object.keys(files));
   const graph=buildArchitectureGraph('s',parsed,new Map());
   return {parsed,graph,...investigateExistingIssues('r','s',parsed,graph,detection)};
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
}
it('links a missing named binding to both sources and accepts equivalent aliases',()=>{
 const fixture={'main.ts':"import {read} from './data';",'data.ts':'export const load=1;'};
 const result=inspectFixture(fixture);
 const item=result.findings.find(f=>f.title==='Check named import read');
 expect(item?.evidenceIds).toHaveLength(2);
 expect(item?.affectedFiles).toEqual(['main.ts','data.ts']);
 expect(inspectFixture({...fixture,'data.ts':'const load=1; export {load as read};'}).findings.some(f=>f.title.includes('named import'))).toBe(false);
});
it('uses the Python grammar for diagnostics and excludes commented declarations',()=>{
 const result=inspectFixture({'bad.py':'def broken(:\n    return 2','views.py':'# def ghost(): pass\nclass View:\n    def show(self): pass'});
 expect(result.parsed[0].syntaxErrors.length).toBeGreaterThan(0);
 expect(result.parsed[1].functions).toEqual(['show']);
 expect(result.parsed[1].symbolLines?.show).toBe(3);
});
it('matches FastAPI parameter routes to concrete browser paths as inferred edges',()=>{
 const result=inspectFixture({'app.py':"@app.get('/api/orders/{id}')\ndef get_order(id): pass",'client.ts':"fetch('/api/orders/3')"});
 expect(result.graph.edges.some(e=>e.edgeType==='api_call' && e.certainty==='Inferred' && e.targetPath==='app.py')).toBe(true);
});

it('does not treat Axios as a server route or link a POST request to a GET handler',()=>{
 const result=inspectFixture({
   'client.ts':"axios.get('/api/missing'); fetch('/api/items', {method:'POST'});",
   'server.ts':"app.get('/api/items', handler);"
 });
 expect(result.parsed[0].routes).toHaveLength(0);
 expect(result.graph.disconnectedApiCalls.map(c=>c.target).sort()).toEqual(['/api/items','/api/missing']);
});

it('resolves explicit workspace package entries without guessing duplicate names',()=>{
 const files={
   'packages/app/client.ts':"import {value} from '@fixture/core';",
   'packages/core/package.json':'{"name":"@fixture/core","exports":"./main.ts"}',
   'packages/core/main.ts':'export const value=1;'
 };
 expect(inspectFixture(files).graph.edges.some(e=>e.targetPath==='packages/core/main.ts'&&e.certainty==='Inferred')).toBe(true);
 expect(inspectFixture({...files,'packages/duplicate/package.json':'{"name":"@fixture/core","exports":"./main.ts"}',
  'packages/duplicate/main.ts':'export const value=2;'}).graph.edges).toHaveLength(0);
});

import {validateRouteReview} from '../server/analysis/routeReview.ts';
it('requires all ten local review checks and refuses citations outside the excerpts',()=>{
 const input={checks:Array.from({length:10},(_,index)=>({index,status:'supported',mechanism:'uncertain',citations:[{source:0,line:5,quote:'app.get'}]}))};
 const excerpts=[{path:'routes.ts',start:5,lines:['app.get("/items", handler);']}];
 expect(validateRouteReview(input,excerpts)).toHaveLength(10);
 expect(validateRouteReview(input,excerpts)[0]).toContain('routes.ts:5');
 expect(()=>validateRouteReview({...input,checks:input.checks.map(check=>({...check,citations:[]}))},excerpts)).toThrow('Supported check requires route evidence');
 expect(()=>validateRouteReview({...input,checks:input.checks.map(check=>({...check,citations:[{source:0,line:6,quote:'app.get'}]}))},excerpts)).toThrow('Unsupported citation');
 expect(()=>validateRouteReview({...input,checks:input.checks.map(check=>({...check,index:0}))},excerpts)).toThrow('Duplicate');
});

it('classifies a backend-only src directory without inventing a frontend',()=>{
 const result=inspectFixture({
  'src/app.js':"import express from 'express'; export const app=express();",
  'src/config.js':"export const port=process.env.PORT;",
  'src/db.js':"export function connect(){}",
  'src/utils.js':"export const trim=x=>x.trim();"
 });
 expect(result.parsed.map(f=>[f.category,f.architecturalLayer])).toEqual([
  ['Backend source','Backend'],['Configuration','Configuration'],
  ['Backend source','Database'],['Shared source','Core']
 ]);
});
it('retains frontend evidence for a browser initializer and a JSX component',()=>{
 const result=inspectFixture({'src/entry.js':"document.querySelector('#app');",'src/View.jsx':'export const View=()=> <div/>;'});
 expect(result.parsed.map(f=>f.category)).toEqual(['Frontend source','Frontend source']);
});

it('finds every literal secret fallback, ignores comments and masks evidence',()=>{
 const source = [
  "export const token=process.env.TOKEN_SECRET || 'literal-token';",
  "export const webhook=process.env['WEBHOOK_SECRET'] ?? 'literal-webhook';",
  "// process.env.ADMIN_SECRET || 'comment-only'",
  "export const second=process.env.TOKEN_SECRET || 'another-literal';",
  "export const external=process.env.EXTERNAL_SECRET || readSecret();",
 ].join('\n');
 const result=inspectFixture({'config.js':source});
 const findings=result.findings.filter(f=>f.title.includes('Hardcoded signing secret fallback'));
 expect(findings.map(f=>f.sourceRanges[0].startLine).sort()).toEqual([1,2,4]);
 expect(findings.every(f=>f.confidence==='Confirmed')).toBe(true);
 expect(JSON.stringify(result.evidence)).not.toMatch(/literal-token|literal-webhook|another-literal/);
});

import {reviewBatches,routeReviewPriority} from '../server/analysis/routeReview.ts';
it('prioritizes sensitive route groups and splits the ten checks into disjoint short batches',()=>{
 const input=['GET /health','POST /auth/login','POST /admin/users','POST /orders','POST /wallet/topup','POST /webhooks/notify'];
 expect(input.sort((a,b)=>routeReviewPriority(a)-routeReviewPriority(b))).toEqual([
  'POST /webhooks/notify','POST /wallet/topup','POST /orders','POST /admin/users','POST /auth/login','GET /health'
 ]);
 expect(reviewBatches.every(batch=>batch.length===2||batch.length===3)).toBe(true);
 expect(reviewBatches.flat().sort((a,b)=>a-b)).toEqual([0,1,2,3,4,5,6,7,8,9]);
});
it('requires evidence from the supplied route flow and a stated mechanism for a suspected finding',()=>{
 const sources=[{path:'wallet.ts',start:12,lines:['return repository.write(amount);']}];
 const checks=[
  {index:3,status:'suspected',mechanism:'input_contract',citations:[{source:0,line:12,quote:'write(amount)'}]},
  {index:4,status:'unverified',mechanism:'uncertain',citations:[]},
 ];
 expect(validateRouteReview({checks},sources,[3,4])[0]).toMatch(/Suspected.+wallet.ts:12/);
 expect(()=>validateRouteReview({checks:[{...checks[0],citations:[]},checks[1]]},sources,[3,4])).toThrow('Finding requires evidence');
 expect(()=>validateRouteReview({checks:[{...checks[0],citations:[{source:1,line:12,quote:'write(amount)'}]},checks[1]]},sources,[3,4])).toThrow('Unsupported citation');
 expect(()=>validateRouteReview({checks:[{...checks[0],citations:[{source:0,line:12,quote:'authorize(amount)'}]},checks[1]]},sources,[3,4])).toThrow('Quote absent');
});
