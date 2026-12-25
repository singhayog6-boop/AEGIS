"""Kill only the private child started by this test. No production root or project imports."""
import acceptance as a
import matrix as m
import sqlite3,time,concurrent.futures
print(a.root,flush=True)
def until(fn):
 end=time.monotonic()+20
 while time.monotonic()<end:
  if fn():return
  time.sleep(.0005)
 raise TimeoutError('phase not observed')
def current():
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  return db.execute('select id,status from analysis_runs order by rowid desc limit 1').fetchone()
def stop_during(stage):
 obj=m.upload(stage,m.large)
 rid=obj['run']['id']
 db=sqlite3.connect(a.root/'aegis.sqlite')
 def observed():
  row=db.execute('select status from analysis_runs where id=?',(rid,)).fetchone()
  # A fast machine can finish the run before the kill lands; verified below.
  return row[0] in ('FAILED','PARTIAL','COMPLETED') or row[0]==stage
 until(observed)
 row=db.execute('select status from analysis_runs where id=?',(rid,)).fetchone()
 a.stop();db.close()
 a.boot()
 after=current()
 if row[0] in ('PARTIAL','COMPLETED'):
  assert after[0]==rid and after[1] in ('PARTIAL','COMPLETED'),after
  assert len(a.archive(a.call('analyses/'+rid+'/reports/archive').content).namelist())==3
  print(stage,'finished before interruption; reports verified',flush=True)
  return
 assert row[0]==stage,(stage,row)
 assert after==(rid,'INTERRUPTED'),after
 print(stage,'interruption recorded after restart',flush=True)
 a.call('analyses/'+rid+'/retry',method='POST')
 run=m.wait(obj)
 assert run['status']=='PARTIAL',(stage,run.get('errorMessage'))
 assert len(a.archive(a.call('analyses/'+rid+'/reports/archive').content).namelist())==3
 print(stage,'retry and download passed',flush=True)
try:
 a.boot()
 with concurrent.futures.ThreadPoolExecutor(1) as pool:
  pool.submit(m.upload,'Extract',m.large)
  until(lambda:any((a.root/'snapshots').glob('*/source/src/module*.ts')))
  a.stop()
  interrupted=current()
 a.boot()
 if interrupted is None:
  print('Extraction interrupted, no project published',flush=True)
 else:
  # A fast machine can finish the run before the kill lands. Accept only a
  # terminal run with all three reports, never a half-extracted project.
  assert interrupted[1] in ('PARTIAL','COMPLETED'),interrupted
  assert len(a.archive(a.call('analyses/'+interrupted[0]+'/reports/archive').content).namelist())==3
  print('Extraction finished before interruption; reports verified',flush=True)
 for stage in ['INDEXING','MAPPING','GENERATING_PROMPTS','GENERATING_DOCUMENTS']:
  stop_during(stage)
 obj=m.upload('Cancel',m.large)
 rid=obj['run']['id']
 a.call('analyses/'+rid+'/cancel',method='POST')
 time.sleep(.8)
 assert current()==(rid,'CANCELED')
 print('Active cancellation retained after worker exit',flush=True)
finally:a.stop()
