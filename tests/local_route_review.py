"""Exercise the installed local route reviewer on synthetic source only."""
import os,json,sqlite3
import acceptance as a
import matrix as m
from xml.etree import ElementTree as ET

os.environ['AEGIS_LOCAL_REVIEW_MODEL']='qwen3.5:4b'
fixture={
 'server.ts':"import {readTask} from './service';\nconst app=express();\napp.get('/api/tasks', authenticate, readTask);",
 'service.ts':"import {load} from './database';\nexport const readTask=(req,res)=>res.json(load(req.user.id));",
 'database.ts':"export const load=(owner)=>db.prepare('SELECT * FROM tasks WHERE owner = ?').all(owner);",
 'README.md':'# Tasks\n- Only the owner can see a task.\n- A task count cannot be negative.\n',
}
try:
 a.boot()
 result=m.upload('Local review fixture',fixture)
 run=m.wait(result)
 assert run['status']=='PARTIAL',run.get('errorMessage')
 stages={row['stageId']:row for row in run['stages']}
 assert stages['understand_project']['status']=='COMPLETED'
 assert stages['review_routes']['evidenceCount']>=2
 assert stages['generate_documents']['processedUnits']==3
 print('Stage durations', {name:stages[name]['durationMs'] for name in ('understand_project','review_routes','generate_documents','validate_outputs')})

 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  context=json.loads(db.execute('select context_json from report_context where run_id=?',(run['id'],)).fetchone()[0])
 rr=context['routeReview']
 print(rr['state'],rr['routes'][0]['outcome'],rr['routes'][0]['checks'],flush=True)
 assert rr['coverage']['reviewedChecks']>=2,rr['routes'][0]['outcome']
 assert len(rr['routes'][0]['checks'])==10 and len(rr['rules'])==2
 product=a.call('analyses/'+run['id']+'/product').json()['product']
 business=next(row for row in product['departments'] if row['department']=='Business logic')
 assert business['verificationStatus'] in ('MODEL_REVIEWED','VERIFIED'),business
 print('Business logic status after accepted model checks:',business['verificationStatus'],flush=True)

 pack=a.archive(a.call('analyses/'+run['id']+'/reports/archive').content)
 doc=a.archive(pack.read('01_Project_Audit_and_Remediation.docx'))
 xml=ET.fromstring(doc.read('word/document.xml'))
 txt=''.join(n.text or '' for n in xml.iter() if n.tag.endswith('}t'))
 for token in ['Route and README Review','database.ts','Only the owner','Suspected']:
  assert token in txt,token
 assert txt.count('BEGIN UNIVERSAL PROJECT RESTRUCTURING PROMPT')==1,txt.count('BEGIN UNIVERSAL')
 assert 'UPR-1.0' in txt and 'BEGIN UNIVERSAL ROUTE' not in txt
 print('Real local model route and README checklist appeared in the downloaded report.')
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  saved=db.execute('select count(*) from route_review_checkpoints where run_id=?',(run['id'],)).fetchone()[0]
 assert saved>=1,saved
 a.stop()
 os.environ['AEGIS_ROUTE_REVIEW_BUDGET_MS']='10000'
 a.boot()
 a.call('analyses/'+run['id']+'/retry',method='POST')
 assert m.wait(result)['status']=='PARTIAL'
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  rereview=json.loads(db.execute('select context_json from report_context where run_id=?',(run['id'],)).fetchone()[0])['routeReview']
 assert 'saved batches reused' in rereview['routes'][0]['outcome']
 assert rereview['coverage']['reviewedChecks']>=rr['coverage']['reviewedChecks']
 print('Restart and Retry reused saved route batches:',saved)
finally:
 a.stop()
