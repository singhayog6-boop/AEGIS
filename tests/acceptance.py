import subprocess,os,time,io,zipfile,requests,tempfile,sqlite3,xml.etree.ElementTree as ET
from pathlib import Path
root=Path(tempfile.mkdtemp(prefix='aegis-test-'))
session=requests.Session();session.trust_env=False
port=os.getenv('AEGIS_TEST_PORT','38219')
base='http://127.0.0.1:'+port
def boot(dev=False):
 global p
 env=dict(os.environ,PORT=port,AEGIS_DATA_DIR=str(root),GEMINI_API_KEY='')
 p=subprocess.Popen(['node','--import','tsx','server.ts']+([] if dev else ['--production']),env=env,stdout=open(root/'output.log','a'),stderr=subprocess.STDOUT)
 for _ in range(100):
  if p.poll()!=None: raise Exception((root/'output.log').read_text()[-800:])
  try:
   if requests.get(base+'/api/health',timeout=2).ok:return
  except requests.ConnectionError:pass
  time.sleep(.1)
 raise Exception('startup timeout')
def call(path,code=200,method='GET',**kw):
 r=session.request(method,base+'/api/'+path,timeout=40,**kw)
 assert r.status_code==code,(path,r.status_code,r.text[:300])
 return r
def stop():
 p.terminate();p.wait()
def archive(b):return zipfile.ZipFile(io.BytesIO(b))
def workflow():
 buf=io.BytesIO()
 files={'package.json':'{"name":"synthetic","dependencies":{"express":"4","react":"19"}}','server.ts':"import express from 'express';\nconst app=express();app.get('/hello',(req,res)=>res.json({email:req.query.email}));",'src/App.tsx':"import {a} from './utils';export function App(){return <div>{a}</div>}",'src/utils.ts':'export const a = 2;','broken.ts':'export const broken = ;'}
 files['README.md']='# API rules\nThe hello route must preserve the response contract.'
 with zipfile.ZipFile(buf,'w') as z:
  for k,v in files.items():z.writestr(k,v)
 health=call('provider/test',method='POST',json={}).json()
 assert not health['configured'] and not health['operational']
 print('Provider unavailable with no key, as required')
 def upload(approved,code):
  return call('projects/import',code,'POST',files={'archive':('demo.zip',buf.getvalue(),'application/zip')},data={'projectName':'OrchidFixture','authorizeAnalysis':approved}).json()
 call('projects',403,headers={'Origin':'http://evil.invalid','X-Forwarded-Host':'evil.invalid'})
 call('projects',403,headers={'Host':'evil.invalid'})
 upload('false',400)
 obj=upload('true',201)
 project='projects/'+obj['projectId']
 run='analyses/'+obj['run']['id']
 call(project+'/analyses',403,'POST',json={'cloudAiAuthorized':True})
 conv=call(project+'/conversations',201,'POST',json={}).json()['conversation']['id']
 call('conversations/'+conv+'/messages/stream',403,'POST',json={'content':'Explain app'})
 print('Host, Origin, inspection consent, cloud override and Ask AI denials passed')
 for i in range(300):
  data=call(run).json()['run']
  if data['status'] in ('FAILED','BLOCKED','PARTIAL','COMPLETED'):break
  time.sleep(.1)
 print(data['status'],data.get('errorMessage'),data['metrics'])
 stages={row['stageId']:row for row in data['stages']}
 assert data['modelActivity']=={kind:{'attempts':0,'accepted':0} for kind in ('understanding','evidenceReview','crossVerification')}
 assert call('provider/usage',params={'runId':data['id']}).json()['usage']==[]
 assert stages['understand_project']['status']=='COMPLETED'
 assert stages['understand_project']['evidenceCount']>0
 assert stages['review_routes']['status']=='COMPLETED' and stages['review_routes']['evidenceCount']==0
 assert 'Static route review (no model needed)' in stages['review_routes']['limitations']
 assert any('Route review ran on static evidence only' in note for note in stages['review_routes']['limitations'])
 graph=call('analyses/'+data['id']+'/evidence-graph?limit=5').json()
 assert graph['nodes'] and graph['truncated'], graph
 assert graph['edgeCounts'].get('matches_rule',0)>0 and graph['edgeCounts'].get('located_in',0)>0, graph['edgeCounts']
 evidence=call('analyses/'+data['id']+'/evidence-graph?kind=evidence&limit=1000').json()
 assert evidence['nodes'] and all(n['kind']=='evidence' for n in evidence['nodes'])
 assert any(n['filePath'] and n['startLine'] for n in evidence['nodes']), 'evidence node without a location'
 call('analyses/'+data['id']+'/evidence-graph?kind=nonsense',400)
 print('Evidence graph links findings, rules and evidence with locations')
 findings=call('analyses/'+data['id']+'/findings').json()['findings']
 assert findings and all(f['groupKey'] for f in findings), 'finding without a group key'
 assert all(0<=f['confidenceScore']<=1 and f['confidenceFactors'] for f in findings), 'finding without a calibrated score'
 print('Findings carry calibrated confidence and group keys')
 pid=data['projectId'];fp=findings[0]['fingerprint']
 assert len(fp)==64, fp
 call('projects/'+pid+'/baseline',method='POST',json={'fingerprint':fp,'kind':'accepted_risk','reason':'Acceptance test disposition','author':'acceptance','expiresAt':None})
 marked=call('analyses/'+data['id']+'/findings').json()['findings']
 assert len(marked)==len(findings) and any(f['fingerprint']==fp and f.get('baseline',{}).get('kind')=='accepted_risk' for f in marked), 'baseline not attached or findings hidden'
 assert any(e['fingerprint']==fp for e in call('projects/'+pid+'/baseline').json()['entries'])
 call('projects/'+pid+'/baseline/'+fp,method='DELETE')
 after=call('analyses/'+data['id']+'/findings').json()['findings']
 assert not any(f['fingerprint']==fp and f.get('baseline') for f in after), 'baseline not removed'
 print('Baseline round-trip annotates without hiding findings')
 rpack={'version':1,'rules':[{'id':'no-console-log','languages':['ts'],'severity':'Low','precision':'medium','message':'Avoid console logging','remediation':'Remove or guard the log','match':{'kind':'regex','pattern':'console\\.log\\('}}]}
 saved=call('projects/'+pid+'/rule-pack',method='PUT',json=rpack).json()
 assert [r['id'] for r in saved['rules']]==['no-console-log'], saved
 assert [r['id'] for r in call('projects/'+pid+'/rule-pack').json()['rules']]==['no-console-log']
 call('projects/'+pid+'/rule-pack',400,'PUT',json={'version':1,'rules':[{'id':'x'}]})
 call('projects/'+pid+'/rule-pack',method='DELETE')
 assert call('projects/'+pid+'/rule-pack').json()['rules']==[]
 print('Rule pack validated, stored and removed')
 audit_entries=call('audit-log?limit=5').json()['entries']
 assert isinstance(audit_entries,list) and len(audit_entries)<=5
 print('Audit log readable and bounded')
 throwaway=call(project+'/conversations',201,'POST',json={}).json()['conversation']['id']
 call('conversations/'+throwaway,method='DELETE')
 call('conversations/'+throwaway,404,'DELETE')
 print('Conversation delete removes the thread')
 assert stages['review_routes']['processedUnits']==stages['review_routes']['totalUnits']==1
 assert all(row['startedAt'] and row['completedAt'] and row['durationMs']>=0 for row in stages.values())
 print('Offline processing:', data['durationMs'], 'ms;', len(stages), 'timed stages; zero Gemini calls and zero local model checks')
 cloud=call('projects/import',201,'POST',files={'archive':('consented.zip',buf.getvalue(),'application/zip')},
            data={'projectName':'ConsentedNoProvider','authorizeAnalysis':'true','cloudAiAuthorized':'true'}).json()
 for _ in range(300):
  no_key=call('analyses/'+cloud['run']['id']).json()['run']
  if no_key['status'] in ('PARTIAL','COMPLETED','FAILED','BLOCKED'):break
  time.sleep(.1)
 assert no_key['cloudAiEnabled'] and no_key['status']=='PARTIAL'
 assert no_key['modelActivity']==data['modelActivity']
 assert call('provider/usage',params={'runId':no_key['id']}).json()['usage']==[]
 print('Cloud consent with no configured provider recorded zero calls and stayed partial')
 for title, extra_files, expected in [
  ('ReadmeOnlyRules', {'README.md':'# Documentation\nPublished lessons must have a title.'}, 'COMPLETED'),
  ('NoReviewCandidates', {}, 'COMPLETED'),
 ]:
  with io.BytesIO() as raw:
   with zipfile.ZipFile(raw,'w') as z:
    z.writestr('index.html','<main>Learning materials</main>')
    for name,contents in extra_files.items():z.writestr(name,contents)
   variant=call('projects/import',201,'POST',files={'archive':('site.zip',raw.getvalue(),'application/zip')},
                data={'projectName':title,'authorizeAnalysis':'true'}).json()
  for _ in range(300):
   variant_run=call('analyses/'+variant['run']['id']).json()['run']
   if variant_run['status'] in ('PARTIAL','COMPLETED','FAILED','BLOCKED'):break
   time.sleep(.1)
  review=next(row for row in variant_run['stages'] if row['stageId']=='review_routes')
  assert variant_run['status']=='PARTIAL' and review['status']==expected,variant_run.get('errorMessage')
  assert review['processedUnits']==review['totalUnits']==0
  if extra_files:
   assert any('0/1 README rule candidates' in note for note in review['limitations'])
  else:
   assert 'No review candidates' in review['limitations']
 print('README-only pending review and no-candidate review distinguished')

 assert data['status']=='PARTIAL'
 prompts=call(run+'/prompts').json()['prompts']
 assert {p['promptType'] for p in prompts}=={'REMEDIATION_DYNAMIC','UPGRADE_DYNAMIC'}
 stage_ids=list(stages)
 assert stage_ids.index('review_routes')<stage_ids.index('generate_prompts')
 assert stages['review_routes']['completedAt']<=stages['generate_prompts']['startedAt']
 for prompt in prompts:
  assert '## Route and business-rule verification' in prompt['content']
  assert 'The hello route must preserve the response contract.' in prompt['content']
  assert 'README.md:2' in prompt['content'] and 'GET /hello' in prompt['content']
  assert 'Model review: 0 fully reviewed routes' in prompt['content']
 print('Both prompts consume saved route and README evidence after the review stage')
 call(project+'/cloud-rule-match',400,'POST',json={'consent':False,'snapshotId':obj['snapshotId'],'token':'hf_fixtureonly1234'})
 call(project+'/cloud-rule-match',404,'POST',json={'consent':True,'snapshotId':'unknown','token':'hf_fixtureonly1234'})
 call('conversations/'+conv+'/messages/local',method='POST',json={'content':'Explain the project stack and server.ts route'})
 local_msg=next(item for item in call('conversations/'+conv+'/messages').json()['messages'] if item['role']=='assistant')
 assert local_msg['modelUsed']=='saved-project-data' and 'Detected stack:' in local_msg['content']
 assert any(citation['filePath']=='server.ts' for citation in local_msg['citations'])
 assert call('provider/usage').json()['usage']==[]
 call('conversations/'+conv+'/messages/local',400,'POST',json={'content':'Read text','attachments':[{'name':'memo.txt','content':'test'}]})
 print('Ask AI local data returned cited results without consent, external calls, or model telemetry')

 def verify():
  reports=call(run+'/reports').json()['reports']
  pack=archive(call(run+'/reports/archive').content)
  assert len(pack.namelist())==len(reports)==3
  texts={}
  for report in reports:
   name=report['filename']
   b=call('reports/'+report['id']+'/download').content
   assert b==pack.read(name)
   doc=archive(b)
   assert doc.testzip()==None
   xml=ET.fromstring(doc.read('word/document.xml'))
   txt=''.join(n.text or '' for n in xml.iter() if n.tag.endswith('}t'))
   assert 'OrchidFixture' in txt
   texts[name[:2]]=''.join(txt.split())
   print(name,len(b))
  for x in prompts: assert ''.join(x['content'].split()) in texts['01']+texts['02'],x.keys()
  for k in files:assert k in texts['03'],k
 verify()
 with sqlite3.connect(root/'aegis.sqlite') as db:
  rid,rel=db.execute('select id,storage_rel_path from reports where run_id=? limit 1',(data['id'],)).fetchone()
  (root/rel).write_bytes(b'altered')
 call('reports/'+rid+'/download',404)
 call(run+'/reports/archive',404)
 print('Tampered single and bulk downloads blocked')
 call(run+'/reports/regenerate',method='POST')
 verify()
 stop();boot()
 verify()
 with sqlite3.connect(root/'aegis.sqlite') as db:
  assert db.execute('pragma integrity_check').fetchone()[0]=='ok' and not db.execute('pragma foreign_key_check').fetchall()
  folder=root/db.execute('select storage_rel_path from snapshots where id=?',(obj['snapshotId'],)).fetchone()[0]/'source'
  for k,v in files.items():assert (folder/k).read_bytes()==v.encode()
 print('Persistence, database integrity, project prompts, handbook coverage and unchanged source passed')
 call(run+'/retry',method='POST')
 for _ in range(120):
  status=call(run).json()['run']
  if status['status'] in ('FAILED','PARTIAL'):break
  time.sleep(.1)
 assert status['status']=='PARTIAL',status.get('errorMessage')
 retry_stages={stage['stageId']:stage for stage in status['stages']}
 assert retry_stages['review_routes']['completedAt']<=retry_stages['generate_prompts']['startedAt']
 print('Partial retry passed')
 second=upload('true',201)
 other='analyses/'+second['run']['id']
 for _ in range(150):
  data=call(other).json()['run']
  if data['status'] in ('PARTIAL','FAILED'):break
  time.sleep(.1)
 assert data['status']=='PARTIAL',data.get('errorMessage')
 def ids(r):return {x['id'] for x in call(r+'/findings').json()['findings']}
 assert ids(run) and ids(other) and ids(run).isdisjoint(ids(other))
 call('projects/'+second['projectId'],method='DELETE')
 assert ids(run)
 print('Two identical projects retained independent findings')
 old=call(run+'/findings').json()
 new=call(project+'/analyses',201,'POST',json={'cloudAiAuthorized':False}).json()['run']
 for _ in range(150):
  state=call('analyses/'+new['id']).json()['run']
  if state['status'] in ('PARTIAL','FAILED'):break
  time.sleep(.1)
 assert state['status']=='PARTIAL',state.get('errorMessage')
 assert call(run+'/findings').json()==old
 call(run+'/reports/regenerate',method='POST')
 verify()
 print('Historical evidence and prompts retained after second run and regeneration')
 if os.getenv('BROWSER_TEST'):exec(Path('tests/browser.py').read_text(encoding='utf-8'),dict(globals(),browser_fixture=buf.getvalue()))
 for _ in range(65):
  r=session.post(base+'/api/unknown',timeout=2)
  if r.status_code==429:break
 assert r.status_code==429 and r.headers['Retry-After']
 print('Write rate limit and Retry-After passed')
if __name__=='__main__':
 os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''
 try:
  boot(True);print('Development health passed');stop()
  boot();workflow()
 finally:
  stop()

