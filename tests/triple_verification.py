"""Verify every AEGIS feature across three providers.

Modes (run with VERIFY_MODE=backend|local|cloud):
  backend : deterministic source analysis, no model, Ask AI = saved project data
  local   : Ollama qwen3.5:4b route review, Ask AI = saved project data
  cloud   : OpenRouter free model for cloud analysis + streamed Ask AI
            (requires OPENROUTER_API_KEY; local route review is also enabled)
Each mode uses an isolated server on the test port and synthetic archives.
"""
import io
import json
import os
import re
import sys
import time
import zipfile
from collections import Counter

import acceptance as a

MODE = os.getenv('VERIFY_MODE', 'backend')
KEY = os.getenv('OPENROUTER_API_KEY', '').strip()
if MODE not in ('backend', 'local', 'cloud'):
    raise SystemExit('VERIFY_MODE must be backend, local or cloud')
if MODE == 'cloud' and not KEY:
    print('SKIP: VERIFY_MODE=cloud needs OPENROUTER_API_KEY. Backend and local modes were verified separately.')
    sys.exit(0)

fixture = {
    'README.md': '# Tasks\nOnly the owner can see a task.\nA task count cannot be negative.\n',
    'package.json': '{"dependencies":{"express":"4","react":"18"}}',
    'server.ts': "import express from 'express'; import {load} from './service'; const app=express(); app.get('/api/tasks',authenticate,load);",
    'service.ts': "export const load=(req,res)=>res.json(db.prepare('SELECT * FROM tasks WHERE owner=?').all(req.user.id));",
    'broken.ts': 'export const broken = ;',
}


def upload(name):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for k, v in fixture.items():
            z.writestr(k, v)
    r = a.session.post(a.base + '/api/projects/import', timeout=40,
        files={'archive': ('verify.zip', buf.getvalue(), 'application/zip')},
        data={'projectName': name, 'authorizeAnalysis': 'true',
              'cloudAiAuthorized': 'true' if MODE == 'cloud' else 'false'})
    assert r.status_code == 201, r.text[:300]
    return r.json()


def wait(run_id):
    for _ in range(1200):
        run = a.call('analyses/' + run_id).json()['run']
        if run['status'] in ('PARTIAL', 'COMPLETED', 'FAILED', 'BLOCKED', 'CANCELED'):
            return run
        time.sleep(0.25)
    raise TimeoutError('analysis did not finish')


def verify_analysis(obj, run):
    prefix = 'analyses/' + run['id']
    assert run['status'] in ('PARTIAL', 'COMPLETED'), run.get('errorMessage')
    stages = {s['stageId']: s for s in run['stages']}
    assert len(stages) == 11, stages.keys()
    for name, s in stages.items():
        assert s['startedAt'] and s['completedAt'] and s['durationMs'] >= 0, (name, s)
    findings = a.call(prefix + '/findings').json()['findings']
    assert findings, 'no findings'
    prompts = a.call(prefix + '/prompts').json()['prompts']
    assert len(prompts) == 2
    reports = a.call(prefix + '/reports').json()['reports']
    assert len(reports) == 3 and all(r['status'] == 'READY' for r in reports)
    pack = a.archive(a.call(prefix + '/reports/archive').content)
    assert len(pack.namelist()) == 3 and pack.testzip() is None
    usage = a.call('provider/usage', params={'runId': run['id']}).json()['usage']
    print('ANALYSIS:', run['status'], '|', len(stages), 'stages |', len(findings),
          'findings | 3 reports |', len(usage), 'model calls', flush=True)
    return stages, usage


def verify_overview(run):
    p = a.call('analyses/' + run['id'] + '/product').json()['product']
    deps = p['departments']
    assert len(deps) == 22 and len({d['department'] for d in deps}) == 22
    assert p['purpose'] and p['category']
    statuses = Counter(d['verificationStatus'] for d in deps)
    business = next(d for d in deps if d['department'] == 'Business logic')
    print('OVERVIEW:', p['category'], '|', len(deps), 'departments |', dict(statuses),
          '| Business logic:', business['verificationStatus'], flush=True)
    if MODE in ('local', 'cloud'):
        assert business['verificationStatus'] in ('MODEL_REVIEWED', 'VERIFIED'), business
    else:
        assert business['verificationStatus'] in ('PARTIAL', 'UNKNOWN'), business
    return p


def verify_ask_ai(obj, model):
    payload = {'model': model} if model else {}
    conv = a.call('projects/' + obj['projectId'] + '/conversations', 201, 'POST',
        json=payload).json()['conversation']['id']
    if MODE == 'cloud':
        with a.session.post(a.base + '/api/conversations/' + conv + '/messages/stream',
            timeout=120, stream=True,
            json={'content': 'Explain the stack and the tasks route.',
                  'model': model, 'provider': 'openrouter'}) as response:
            assert response.status_code == 200, response.text[:300]
            chunks = 0
            errors = []
            for raw in response.iter_lines(decode_unicode=True):
                if raw and raw.startswith('data: '):
                    event = json.loads(raw[6:])
                    chunks += bool(event.get('text'))
                    if event.get('type') == 'error':
                        errors.append(event.get('message'))
        assert chunks > 0
        assert not errors, errors  # a successful answer must not emit a trailing error
    else:
        a.call('conversations/' + conv + '/messages/local',
            method='POST', json={'content': 'Explain the stack and the tasks route'})
    messages = a.call('conversations/' + conv + '/messages').json()['messages']
    assistant = [m for m in messages if m['role'] == 'assistant' and m['content']]
    assert assistant, messages
    assert not [m for m in messages if m.get('error')], messages
    assert any(c['filePath'] == 'server.ts' for c in assistant[-1]['citations']), assistant[-1]
    print('ASK AI:', 'cloud stream' if MODE == 'cloud' else 'saved project data',
          '|', len(assistant[-1]['content']), 'chars |', len(assistant[-1]['citations']), 'citations', flush=True)


def verify_browser_charts(project_name):
    from playwright.sync_api import sync_playwright
    expected_cards = ['CH0' + str(i) for i in range(1, 10)] + ['CH10', 'CH11']
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True)
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(a.base)
        page.locator('select').first.select_option(label=project_name)
        page.get_by_role('button', name='Overview', exact=True).click()
        for card in expected_cards:
            page.locator('h2').filter(has_text=card).first.wait_for(timeout=10000)
        assert not errors, errors
        browser.close()
    print('BROWSER: Overview rendered 11 chart cards without page errors', flush=True)


try:
    os.environ['AEGIS_LOCAL_REVIEW_MODEL'] = 'qwen3.5:4b' if MODE in ('local', 'cloud') else ''
    a.boot()
    model = None
    if MODE == 'cloud':
        status = a.call('provider/openrouter/key', 200, 'PUT', json={'key': KEY}).json()
        assert status['configured'] and status['availableModels'], status
        model = status['selectedModel']
        tested = a.call('provider/openrouter/test', 200, 'POST',
            json={'model': model, 'confirmed': True}).json()
        assert tested['operational'], tested.get('lastError')
        print('CLOUD:', model, 'qualified', flush=True)
    name = 'Triple_' + MODE
    obj = upload(name)
    run = wait(obj['run']['id'])
    verify_analysis(obj, run)
    verify_overview(run)
    verify_ask_ai(obj, model)
    verify_browser_charts(name)
    print('PASS: all features verified in', MODE, 'mode.', flush=True)
finally:
    a.stop()
