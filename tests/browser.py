from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',headless=True)
 page=browser.new_page()
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.set_default_timeout(6000)
 page.context.grant_permissions(['clipboard-read','clipboard-write'],origin=base)
 page.goto(base)
 page.locator('select').first.select_option(label='OrchidFixture')
 page.wait_for_timeout(350)
 for w in (1024,1440,1920,2560):
  page.set_viewport_size({'width':w,'height':900})
  for name in ['Projects','Analysis','Overview','Issues','Engineering Gaps','Architecture','Explorer','Ask AI','Reports','Settings']:
   button=page.get_by_role('button',name=name,exact=True).first
   button.focus()
   page.keyboard.press('Enter')
   page.wait_for_timeout(300)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,name)
   assert not errors,errors
   assert page.locator('nav').count() or page.get_by_role('button',name='Settings',exact=True).count(),page.locator('body').inner_text()[:300]
   assert 'Something went wrong' not in page.locator('body').inner_text()
   if w in (1024,1440):page.screenshot(path=str(root/(name+str(w)+'.png')))
  print('Keyboard navigation and page width',w,errors)
 original=page.evaluate('innerWidth')
 page.keyboard.press('Control+=')
 page.wait_for_timeout(250)
 print('Native zoom shortcut innerWidth',original,page.evaluate('innerWidth'))
 page.keyboard.press('Control+0')
 page.set_viewport_size({'width':1024,'height':640})
 page.evaluate("document.body.style.zoom='125%'")
 page.get_by_role('button',name='Import Project').first.click()
 page.screenshot(path=str(root/'Upload.png'))
 assert not page.get_by_role('checkbox').last.is_checked()
 page.keyboard.press('Escape')
 assert page.get_by_role('dialog').count()==0
 print('Upload opened. Fixture location',root)
 page.evaluate("document.body.style.zoom='100%'")
 page.set_viewport_size({'width':1440,'height':900})
 page.get_by_role('button',name='Import Project').first.click()
 page.locator('input[type=file]').last.set_input_files({'name':'BrowserFixture.zip','mimeType':'application/zip','buffer':browser_fixture})
 page.get_by_role('dialog').get_by_role('checkbox').first.check()
 with page.expect_response('**/api/projects/import',timeout=10000) as upload:
  page.get_by_role('button',name='Start Analysis').click()
 assert upload.value.status==201
 uploaded=upload.value.json()['run']['id']
 page.wait_for_function("document.querySelector('select').selectedOptions[0].textContent.includes('BrowserFixture')")
 page.wait_for_timeout(300)
 page.get_by_text('PARTIAL',exact=True).first.wait_for(timeout=20000)
 page.get_by_role('button',name='Analysis',exact=True).click()
 page.get_by_text('No cloud model analysis calls recorded.',exact=False).wait_for()
 page.get_by_text('Cloud AI permission: Off',exact=False).wait_for()
 page.get_by_text('Local model review disabled',exact=True).wait_for()
 page.get_by_text('Model skipped',exact=True).wait_for()
 page.get_by_text('Model checks validated',exact=True).wait_for()
 page.get_by_role('button',name='Settings',exact=True).click()
 page.get_by_role('heading',name='Gemini call history').wait_for()
 page.get_by_text('No Gemini calls recorded.',exact=True).wait_for()
 page.get_by_role('button',name='Ask AI',exact=True).click()
 page.get_by_placeholder('Ask about architecture, defects, routes, compliance, or remediation...').fill('Explain the project stack and server.ts route')
 page.get_by_role('button',name='Send',exact=True).click()
 page.get_by_text('Saved project evidence · local lookup.',exact=False).wait_for()
 page.get_by_role('button',name='server.ts',exact=True).wait_for()
 print('Pipeline separates local processing and recorded model results')

 page.get_by_role('button',name='Reports',exact=True).click()
 with page.expect_download(timeout=15000) as dl:
  page.locator('a[href="/api/analyses/'+uploaded+'/reports/archive"]').click(timeout=12000)
 with zipfile.ZipFile(dl.value.path()) as z:assert len(z.namelist())==3 and z.testzip()==None
 prompts=call('analyses/'+uploaded+'/prompts').json()['prompts']
 for typ,label in [('REMEDIATION_DYNAMIC','Dynamic Remediation Prompt'),('UPGRADE_DYNAMIC','Dynamic Upgrade Prompt')]:
  page.get_by_role('button',name=__import__('re').compile(label)).click()
  expected=next(p['content'] for p in prompts if p['promptType']==typ)
  assert page.locator('pre[aria-label="Full prompt"]').text_content()==expected
  page.get_by_role('button',name='Copy Full Prompt').click()
  assert page.evaluate('navigator.clipboard.readText()').replace('\r\n','\n')==expected
 print('Both prompt viewer and clipboard comparisons passed')
 print('Browser ZIP upload, local authorization and Download All passed')
 assert not errors
 browser.close()
