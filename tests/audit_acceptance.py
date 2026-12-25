import os, sqlite3
os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''
import acceptance as a
import matrix as m

def audit(expect_fixed):
 files={
  'README.md':'# Audit fixture\nA small local configuration example.',
  'config.js':"export const key = process.env.WEBHOOK_SECRET || 'fixture-default-only';",
 }
 obj=m.upload('AuditAcceptance',files)
 run=m.wait(obj)
 assert run['status']=='PARTIAL',run.get('errorMessage')
 prefix='analyses/'+run['id']
 source=a.call('snapshots/'+run['snapshotId']+'/source',params={'path':'config.js'}).json()
 literal_visible='fixture-default-only' in source['content']
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  rid,location=db.execute('select id,storage_rel_path from reports where run_id=? order by report_number',(run['id'],)).fetchone()
 with (a.root/location).open('ab') as stream:stream.write(b'fixture-only-integrity-test')
 status=next(row['status'] for row in a.call(prefix+'/reports').json()['reports'] if row['id']==rid)
 a.call('reports/'+rid+'/download',404)
 print({'fallback_literal_visible':literal_visible,'changed_report_status':status},flush=True)
 if expect_fixed:
  assert not literal_visible
  assert status=='UNAVAILABLE'
  a.call(prefix+'/reports/regenerate',method='POST')
  assert a.call(prefix+'/reports/archive').status_code==200
  assert all(row['status']=='READY' for row in a.call(prefix+'/reports').json()['reports'])
  with sqlite3.connect(a.root/'aegis.sqlite') as db:
   relative=db.execute('select storage_rel_path from snapshots where id=?',(run['snapshotId'],)).fetchone()[0]
  changed=a.root/relative/'source'/'config.js'
  changed.write_bytes(changed.read_bytes().replace(b'fixture-default-only',b'changed-default-only'))
  a.call('snapshots/'+run['snapshotId']+'/source',409,params={'path':'config.js'})
  print('Source display redacts fallback, rejects changed source, and regenerated reports recover status and downloads.',flush=True)
 else:
  assert literal_visible and status=='READY'

try:
 a.boot()
 audit(os.getenv('EXPECT_FIXED','1')=='1')
finally:
 a.stop()
