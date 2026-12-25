"""Prove actual stage separation and detect changes to the stored archive."""
import acceptance as a
import matrix as m
import sqlite3

fixture={
 'package.json':'{"dependencies":{"express":"4"}}',
 'server.js':"import express from 'express'; const app=express(); app.get('/api/status',(req,res)=>res.json({ok:true}));",
 'README.md':'# Example\nEach status query returns the current state.\n',
}
try:
 a.boot()
 obj=m.upload('StageFixture',fixture)
 run=m.wait(obj)
 stages={s['stageId']:s for s in run['stages']}
 assert stages['understand_project']['status']=='COMPLETED'
 assert stages['review_routes']['status']=='COMPLETED'
 assert stages['review_routes']['processedUnits']==1
 assert [stages[x]['processedUnits'] for x in ('generate_documents','validate_outputs')]==[3,3]
 for name in ['understand_project','review_routes','generate_documents','validate_outputs']:
  s=stages[name]
  print(name,s['status'],s['durationMs'],s['processedUnits'],s['limitations'],flush=True)
 assert len(a.archive(a.call('analyses/'+run['id']+'/reports/archive').content).namelist())==3
 with sqlite3.connect(a.root/'aegis.sqlite') as db:
  folder=a.root/db.execute('select storage_rel_path from snapshots where id=?',(obj['snapshotId'],)).fetchone()[0]
 with (folder/'original.zip').open('ab') as f:f.write(b'fixture corruption')
 second=a.call('projects/'+obj['projectId']+'/analyses',201,'POST',json={'cloudAiAuthorized':False}).json()
 rejected=m.wait(second)
 assert rejected['status']=='FAILED'
 assert 'fingerprint' in rejected['errorMessage'],rejected['errorMessage']
 print('Archive modification blocked a new analysis',flush=True)
finally:a.stop()
