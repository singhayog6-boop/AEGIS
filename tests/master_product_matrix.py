"""Product acceptance categories exercise source inference, not runtime claims."""
import os
os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''
import acceptance as a
import matrix as m

def api_project(purpose, route, body='return res.json({status:"ok"});'):
 return {
  'README.md':'# Fixture\n'+purpose,
  'package.json':'{"dependencies":{"express":"4"}}',
  'server.js':"import express from 'express'; const app=express(); app.post('"+route+"',(req,res)=>{"+body+"});",
 }

extra={
 'Education':api_project('Teachers assign practice exercises and record progress for students.','/api/exercises'),
 'Healthcare':api_project('Clinic staff organize appointment notes using synthetic development data.','/api/notes'),
 'Portfolio':{'README.md':'# Artist portfolio\nAn illustrator presents recent editorial artwork and contact information.','index.html':'<main>Portfolio</main>'},
 'SaaS':api_project('Teams record revisions to shared project workspaces.','/api/workspaces'),
 'AIWorkflow':api_project('Researchers queue text summaries for editorial review.','/api/summaries'),
 'Booking':api_project('Visitors reserve workshop slots and staff review requests.','/api/reservations'),
 'Internal':api_project('Facilities staff record equipment inspections and follow-up work.','/api/inspections'),
 'Social':api_project('Community members submit event updates for volunteer moderators to review.','/api/events'),
 'DeveloperTools':{'README.md':'# Cache inventory\nDevelopers list locally generated files before a build.','main.py':'def inventory(paths):\n    return list(paths)\n'},
 'Custom':api_project('Field teams submit tidal instrument calibration records for curation.','/api/calibration'),
 'Commerce':api_project('Local makers maintain a shared inventory of items for community collection.','/api/catalog'),
 'DisconnectedUI':{'package.json':'{"dependencies":{"react":"18"}}','App.jsx':"export function App(){return <button onClick={()=>fetch('/api/review')}>Request review</button>;}",'README.md':'# Review tool\nEditors request a review before publishing articles.'},
 'SyntaxFixture':{'broken.js':'export const broken = ;','README.md':'# Syntax fixture\nIntentionally malformed synthetic module for a parser check.'},
}
try:
 a.boot()
 for name,files in extra.items():
  obj=m.upload(name,files); run=m.wait(obj)
  assert run['status']=='PARTIAL',run.get('errorMessage')
  prefix='analyses/'+run['id']
  board=a.call(prefix+'/product').json()['product']
  assert board['purpose'] in files['README.md'],(name,board['purpose'])
  assert len(board['departments'])==22 and any(row['verificationStatus']=='UNKNOWN' for row in board['departments'])
  findings=a.call(prefix+'/findings').json()['findings']
  syntax=[row for row in findings if row['title'].startswith('Syntax error')]
  assert (len(syntax)>0)==(name=='SyntaxFixture'),(name,syntax)
  if name=='Portfolio':
   assert not any(row['department'] in ('Authentication','Database','AI engineering') and row['applicability']=='APPLICABLE' for row in board['departments'])
  if name=='DisconnectedUI':
   assert any(feature['status']=='DISCONNECTED' for feature in board['features'])
  assert len(a.archive(a.call(prefix+'/reports/archive').content).namelist())==3
  print(name,'passed',flush=True)
 print('13 product variants passed. Known syntax defect and clean syntax cases distinguished. This matrix does not assess runtime or industry compliance.')
finally:
 a.stop()
