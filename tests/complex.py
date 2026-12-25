"""Large, isolated mixed-language archive and published-artifact checks."""
import acceptance as a
import matrix as m
from concurrent.futures import ThreadPoolExecutor
from time import monotonic

fixture={
 'package.json':'{"private":true,"workspaces":["packages/*"]}',
 'packages/shared/package.json':'{"name":"@fixture/shared","exports":"./src/index.ts"}',
 'packages/shared/src/index.ts':'export const shared = 1;',
 'packages/site/src/view.ts':"""import {shared} from '@fixture/shared';
fetch('/api/items/3');
fetch('/api/items/4', {method:'POST'});
export const count = shared;
""",
 'services/api/requirements.txt':'fastapi',
 'services/api/main.py':"""from records import load
@app.get('/api/items/{record_id}')
def fetch_item(record_id):
    return load(record_id)
""",
 'services/api/records.py':'def load(value):\n    return {"id": value}\n',
 'packages/shared/src/broken.ts':'export const error = ;',
}
for i in range(2800):
 name=f'packages/shared/src/item{i:04}.ts'
 previous='index' if i==0 else f'item{i-1:04}'
 fixture[name]=f"import * as previous from './{previous}';\nexport const item{i} = [previous, {i}];"
fixture['packages/site/src/chain.ts']="export {item2799} from '../../shared/src/item2799';"
m.cases['Complex']=fixture
try:
 started=monotonic()
 a.boot()
 obj=m.upload('Complex',fixture)
 m.verify('Complex',obj)
 rid=obj['run']['id']
 prefix='analyses/'+rid
 graph=a.call('snapshots/'+obj['snapshotId']+'/architecture').json()
 edges=graph['edges']
 assert any(e['targetPath']=='packages/shared/src/index.ts' and e['label']=='Workspace package' for e in edges)
 assert any(e['targetPath']=='services/api/records.py' for e in edges)
 assert any(e['targetPath']=='services/api/main.py' and e['edgeType']=='api_call' for e in edges)
 assert any(e['targetPath']=='UNRESOLVED_ROUTE:/api/items/4' for e in edges)
 results=a.call(prefix+'/findings').json()['findings']
 assert sum(f['confidence']=='Confirmed' for f in results)==1
 report_ids=a.call(prefix+'/reports').json()['reports']
 def download():
  for _ in range(3):
   archive=a.archive(a.call(prefix+'/reports/archive').content)
   assert len(archive.namelist())==3 and archive.testzip() is None
 with ThreadPoolExecutor(max_workers=2) as pool:
  pending=pool.submit(download)
  a.call(prefix+'/reports/regenerate',method='POST')
  pending.result()
 assert a.call(prefix+'/reports').json()['reports'][0]['id']==report_ids[0]['id']
 print(len(fixture),'files',len(edges),'edges',round(monotonic()-started,2),'seconds total; 3 complete downloads during regeneration')
finally:
 a.stop()
