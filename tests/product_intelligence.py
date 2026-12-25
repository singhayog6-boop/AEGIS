"""Verify product evidence through archive intake, API, browser and report output."""
import os
import re
os.environ['AEGIS_LOCAL_REVIEW_MODEL']=''
from pathlib import Path
import acceptance as a
import matrix as m
from xml.etree import ElementTree as ET
from playwright.sync_api import sync_playwright

fixture={
 'package.json':'{"dependencies":{"express":"4","react":"18"}}',
 'src/routes/catalog.js':"router.get('/api/products', listProducts); router.get('/api/orders', listOrders); router.get('/api/admin/products', listAdminProducts);",
 'src/Checkout.jsx':"export function Checkout(){return <button onClick={()=>fetch('/api/checkout',{method:'POST'})}>Checkout</button>;}",
 'README.md':'# Tidal Workshop\nThis application catalogs community repair supplies and tracks collection requests.\nIntended users: volunteer coordinators\nRoles: collection coordinator',
}
try:
 a.boot()
 upload=m.upload('ProductProof',fixture)
 run=m.wait(upload)
 assert run['status']=='PARTIAL',run.get('errorMessage')
 endpoint='analyses/'+run['id']
 product=a.call(endpoint+'/product').json()['product']
 assert product['version']==2
 departments=product['departments']
 assert len(departments)==22 and len({d['department'] for d in departments})==22
 assert any('Department evidence gate' in note for note in run['coverageNotes'])
 for department in departments:
  assert department['verificationStatus'] in ('PARTIAL','UNKNOWN')
  for point in department['evidence']:
   assert 1<=point['line']<=len(fixture[point['path']].splitlines())
  for advice in department['recommendedImprovements']:
   assert advice['existingFiles'] and all(file in fixture for file in advice['existingFiles'])
   assert advice['verification'] and advice['why'] and advice['integration']

 assert 'community repair supplies' in product['purpose']
 assert product['roles'][0]['name']=='collection coordinator'
 assert 'volunteer coordinators' in product['audience'][0]['reason']
 assert product['confidence']=='inferred'
 assert any(item['name']=='Connection to /api/checkout' and item['status']=='DISCONNECTED' for item in product['features'])
 package=a.archive(a.call(endpoint+'/reports/archive').content)
 assert len(package.namelist())==3
 template=re.search(r'BEGIN UNIVERSAL PROJECT RESTRUCTURING PROMPT.*?END UNIVERSAL PROJECT RESTRUCTURING PROMPT',Path('shared/templates.ts').read_text(encoding='utf-8'),re.S).group()
 approved=Path('BLUEPRINT.md').read_text(encoding='utf-8')
 assert template in approved
 for name in package.namelist():
  doc=a.archive(package.read(name))
  tree=ET.fromstring(doc.read('word/document.xml'))
  rendered=''.join(node.text or '' for node in tree.iter() if node.tag.endswith('}t'))
  assert 'Product and workflow evidence' in rendered,name
  assert ('DISCONNECTED' if name.startswith('01') else 'Observ' if name.startswith('02') else 'Registered request workflows') in rendered,name
  if name.startswith('02'):
   assert 'Department coverage matrix' in rendered
   assert all(d['department'] in rendered for d in departments)
  if name.startswith('01'):
   compact=lambda text:re.sub(r'\s+','',text)
   assert compact(template) in compact(rendered)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome')
  page=browser.new_page()
  page.goto(a.base)
  page.locator('select').first.select_option(label='ProductProof')
  page.get_by_role('button',name='Overview',exact=True).click()
  page.get_by_text('Connection to /api/checkout · DISCONNECTED',exact=True).wait_for()
  page.get_by_text('Department coverage · 22 areas',exact=True).click()
  page.get_by_text('AI engineering · NOT_APPLICABLE · UNKNOWN',exact=True).wait_for()
  page.screenshot(path=str(a.root/'product-overview.png'))
  page.get_by_role('button',name='Architecture',exact=True).click()
  page.locator('[data-id="src/Checkout.jsx"]').click()
  page.get_by_text('Connection to /api/checkout · DISCONNECTED',exact=True).wait_for()
  page.get_by_role('button',name='Inspect in Explorer',exact=True).click()
  page.get_by_role('button',name='Interface and service integration · line 1').wait_for()
  page.get_by_role('button',name='Ask AI',exact=True).click()
  page.get_by_text('Inspect saved project data',exact=True).click()
  page.get_by_text('Product · '+product['category'],exact=True).wait_for()
  page.screenshot(path=str(a.root/'saved-project-data.png'))
  page.get_by_text('Reports',exact=True).first.wait_for()
  browser.close()
 (a.root/'product-reports.zip').write_bytes(a.call(endpoint+'/reports/archive').content)
 print('Evidence folder',a.root)
 a.stop();a.boot()
 assert a.call(endpoint+'/product').json()['product']==product
 print('Custom product intent, disconnected workflow, API, browser, three reports, approved UPR and restart verified.')
 fixtures={
  'Signal Atlas':{'index.html':'<main>Signal atlas</main>','README.md':'# Signal Atlas\nA public guide to community radio signals and antenna locations.'},
  'Sediment Relay':{'worker.js':"const router={}; router.post('/api/sediment-batches', submitBatch);", 'README.md':'# Sediment Relay\nThis service queues sediment sampling batches for field researchers.'},
  'Quilt Relay':{'ui.jsx':"export function Relay(){return <button onClick={()=>fetch('/api/pattern-samples',{method:'POST'})}>Send sample</button>}",'service.js':"router.post('/api/pattern-samples', storeSample);",'README.md':'# Quilt Relay\nAn application for community quilt pattern submissions and review.'},
  'Undocumented tool':{'tool.py':'def run(): return 3'},
 }
 products={}
 for title,files in fixtures.items():
  row=m.wait(m.upload(title,files))
  assert row['status']=='PARTIAL',row.get('errorMessage')
  products[title]=a.call('analyses/'+row['id']+'/product').json()['product']
 areas=lambda title:{e['area'] for e in products[title]['expectations']}
 assert areas('Signal Atlas')=={'Accessibility and interaction design'}
 assert areas('Sediment Relay')=={'Request contract and state change'}
 assert areas('Quilt Relay')=={'Request contract and state change','Accessibility and interaction design'}
 assert all(len(p['departments'])==22 for p in products.values())
 assert products['Undocumented tool']['confidence']=='unknown' and products['Undocumented tool']['expectations']==[]
 assert any(f['name']=='/api/pattern-samples request flow' for f in products['Quilt Relay']['features'])
 print('Five fixtures retained all 22 departments, grounded file references and partial acceptance when verification was incomplete.')
finally:
 a.stop()
