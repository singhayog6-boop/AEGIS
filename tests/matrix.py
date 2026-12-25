"""Isolated black-box fixtures. Start from repository root."""
import acceptance as a
import os
os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''  # deterministic by default; suites that want a local model override after import
import time,io,zipfile,sqlite3,concurrent.futures,requests
from xml.etree import ElementTree
static={'index.html':'<main><h1>Garden</h1></main><link href="./site.css" rel="stylesheet">','site.css':'main{padding:1rem}'}
react={'package.json':'{"dependencies":{"react":"18","express":"4"}}','src/App.tsx':"export function App(){return <button onClick={()=>fetch('/api/tasks')}>Load</button>}",'server.ts':"import express from 'express';\nconst app=express();\napp.get('/api/tasks', (req,res)=>res.json([]));"}
py={'requirements.txt':'fastapi','main.py':"from fastapi import FastAPI\nfrom service import list_tasks\napp = FastAPI()\n@app.get('/api/tasks')\nasync def tasks():\n    return list_tasks()\n",'service.py':'def list_tasks():\n    return []\n'}
large={'src/module%d.ts'%i:'export const value%d = %d;'%(i,i) for i in range(320)}
large['package.json']='{"name":"fixture"}'
cases={'Static':static,'ReactNode':react,'Python':py,'Mixed':{**py,**react},
 'Monorepo':{'package.json':'{"workspaces":["packages/*"]}',**{'packages/web/'+k:v for k,v in react.items()},**{'packages/service/'+k:v for k,v in py.items()}},
 'Large':large,'Incomplete':{'src/main.ts':"import './absent.ts';",'index.html':'<script src="./src/main.ts"></script>'},
 'Defects':{'bad%d.ts'%i:'export const issue%d = ;'%(i) for i in range(32)},
 'Privacy':{**react,'src/Form.tsx':'export function Form(){return <input type="email"/>}','routes.ts':"app.post('/profile',(req,res)=>db.save(req.body.email));"}}
def upload(name,files):
 b=io.BytesIO()
 with zipfile.ZipFile(b,'w') as z:
  for k,v in files.items():z.writestr(k,v)
 r=requests.post(a.base+'/api/projects/import',files={'archive':('sample.zip',b.getvalue(),'application/zip')},data={'projectName':name,'authorizeAnalysis':'true'},timeout=40)
 assert r.status_code==201,r.text[:200]
 return r.json()
def wait(obj):
 end=time.monotonic()+int(__import__('os').getenv('AEGIS_TEST_WAIT_SECONDS','165'))
 while time.monotonic()<end:
  run=a.call('analyses/'+obj['run']['id']).json()['run']
  if run['status'] in ('BLOCKED','FAILED','PARTIAL','CANCELED','COMPLETED'):return run
  time.sleep(.25)
 raise TimeoutError()
def verify(name,obj):
 run=wait(obj);prefix='analyses/'+run['id']
 assert run['status']=='PARTIAL',(name,run.get('errorMessage'))
 if name=='Large':
  page=a.call('snapshots/'+obj['snapshotId']+'/files?page=2&pageSize=20').json()
  assert page['total']==321 and len(page['items'])==len(page['fileIntel'])==20
  assert {x['relativePath'] for x in page['items']}=={x['relativePath'] for x in page['fileIntel']}
 findings=a.call(prefix+'/findings').json()
 prompts={x['promptType']:x['content'] for x in a.call(prefix+'/prompts').json()['prompts']}
 caps=a.call(prefix+'/capabilities').json()['capabilities']
 for c in caps:
  if c['applicable'] and c['status'] in ['MISSING','PARTIAL','DEFECTIVE']:assert '['+c['capabilityId']+']' in prompts['UPGRADE_DYNAMIC']
 confirmed=[f for f in findings['findings'] if f['confidence']=='Confirmed']
 for f in confirmed:
  assert '['+f['id']+']' in prompts['REMEDIATION_DYNAMIC']
  assert f['evidenceIds'] and set(f['evidenceIds'])<=set(e['id'] for e in findings['evidence'])
  for r in f['sourceRanges']:assert 1<=r['startLine']<=r['endLine']<=len(cases[name][r['filePath']].split('\n'))
 pack=a.archive(a.call(prefix+'/reports/archive').content)
 assert len(pack.namelist())==3
 docs={}
 for fname in pack.namelist():
  z=a.archive(pack.read(fname));assert z.testzip()==None
  xml=ElementTree.fromstring(z.read('word/document.xml'))
  txt=''.join(n.text or '' for n in xml.iter() if n.tag.endswith('}t'))
  assert 'PARTIAL COVERAGE' in txt and name in txt
  docs[fname[:2]]=''.join(txt.split())
 for k,v in prompts.items():assert ''.join(v.split()) in docs['02' if k=='UPGRADE_DYNAMIC' else '01']
 for path in cases[name]:assert path in docs['03'],path
 if name=='Defects':assert len(set(f['affectedFiles'][0] for f in confirmed if 'Syntax error' in f['title']))==32
 if name=='Static':assert not confirmed
 if name=='Incomplete':assert any('absent.ts' in f['title'] for f in confirmed)
 if name=='Privacy':
  records=a.call(prefix+'/legal').json()['legalAssessments']
  assert any('routes.ts' in l['dataHandlingFlow'] and 'Form.tsx' in l['dataHandlingFlow'] for l in records)
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  folder=a.root/db.execute('select storage_rel_path from snapshots where id=?',(obj['snapshotId'],)).fetchone()[0]/'source'
  for path,data in cases[name].items():assert (folder/path).read_bytes()==data.encode()
 print(name,len(cases[name]),'files',len(confirmed),'confirmed',len(caps),'controls',run['metrics']['analysisDurationMs'],'ms',list(map(len,docs.values())),run['id'],flush=True)
if __name__=='__main__':
 print(a.root,flush=True)
 try:
  a.boot()
  with concurrent.futures.ThreadPoolExecutor(2) as pool:
   pending=[(k,pool.submit(upload,k,v)) for k,v in cases.items()]
   for k,p in pending:verify(k,p.result())
 finally:a.stop()
