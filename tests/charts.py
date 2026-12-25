"""Reconcile all eleven chart value lists with an isolated project's API records."""
import os
os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''
import acceptance as a
import matrix as m
from collections import Counter
import sqlite3
from playwright.sync_api import sync_playwright

fixture={
 'package.json':'{"dependencies":{"express":"4","react":"18"}}',
 'src/App.jsx':'export function App(){return <main>Test</main>}',
 'server.js':"import express from 'express'; const app=express(); app.get('/api/ok',(req,res)=>res.json({ok:true}));",
 'broken.js':'export const broken = ;',
 'node_modules/synthetic/index.js':'export const skip=true;',
 'README.md':'# Chart fixture',
}
def counts(rows,key):
 return dict(Counter(map(key,rows)))

try:
 a.boot()
 obj=m.upload('ChartProof',fixture); run=m.wait(obj)
 assert run['status']=='PARTIAL',run.get('errorMessage')
 rid=run['id']; sid=run['snapshotId']; prefix='analyses/'+rid
 architecture=a.call('snapshots/'+sid+'/architecture',params={'runId':rid}).json()
 files=architecture['files']; meaningful=[f for f in files if not f['excluded']]
 excluded=len(files)-len(meaningful)
 assert excluded>=1, files
 a.call('snapshots/'+sid+'/architecture',404,params={'runId':'nonexistent'})
 findings=a.call(prefix+'/findings').json()['findings']
 capabilities=a.call(prefix+'/capabilities').json()['capabilities']
 reports=a.call(prefix+'/reports').json()['reports']
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  sql="INSERT INTO model_usage(id,run_id,responsibility,model,latency_ms,success,created_at) VALUES(?,?,?,'fixture',?,?,?)"
  db.execute(sql,('run-one',rid,'understanding',123,0,'2026-12-01'))
  db.executemany(sql,[(f'other-{i}','other','unrelated',999,1,'2026-12-02') for i in range(60)])
 usage=a.call('provider/usage',params={'runId':rid}).json()['usage']
 assert len(usage)==1 and usage[0]['latencyMs']==123
 layers={f['relativePath']:f['architecturalLayer'] for f in meaningful}
 distribution=lambda key,keys:{k:sum(row[key]==k for row in findings) for k in keys}
 expected={
  'CH01':distribution('severity',['Critical','High','Medium','Low','Informational']),
  'CH02':counts(findings,lambda f:f['category']),
  'CH03':counts(findings,lambda f:f['confidence']),
  'CH04':counts(meaningful,lambda f:f['category']),
  'CH05':counts(architecture['snapshot']['technologies'],lambda t:t['family']),
  'CH06':{st.replace('_',' '):sum(c['status']==st for c in capabilities) for st in ['PRESENT_EVIDENCED','PRESENT_UNVERIFIED','DEFECTIVE','PARTIAL','MISSING','UNKNOWN','NOT_APPLICABLE']},
  'CH07':{p:sum(c['applicable'] and c['status'] in ('MISSING','PARTIAL','DEFECTIVE') and c['priority']==p for c in capabilities) for p in ('P0','P1','P2','P3')},
  'CH08':{'Meaningful Indexed':len(meaningful),'Excluded (Deps/Build/Binary)':excluded},
  'CH09':counts(findings,lambda f:layers.get((f['affectedFiles'] or [''])[0],'Cross-Cutting')),
  'CH10':{'understanding #1 (failed)':123},
  'CH11':{'Ready':sum(r['status']=='READY' for r in reports),'Failed':sum(r['status']=='FAILED' for r in reports),'Unavailable':3-sum(r['status'] in ('READY','FAILED') for r in reports)}
 }
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  page=browser.new_page()
  page.goto(a.base)
  page.locator('select').first.select_option(label='ChartProof')
  page.get_by_role('button',name='Overview',exact=True).click()
  for key,wanted in expected.items():
   card=page.locator('h2').filter(has_text=key).locator('../..')
   card.get_by_text('Show values',exact=True).click()
   actual=card.locator('dl').evaluate("dl=>Object.fromEntries([...dl.querySelectorAll('div')].map(x=>[x.querySelector('dt').textContent,Number(x.querySelector('dd').textContent)]))")
   assert actual==wanted,(key,actual,wanted)
   print(key,actual,flush=True)
  print('All 11 chart values match saved run data. Excluded entries and scoped provider durations verified.')
  browser.close()
finally:
 a.stop()
