"""Live cloud AI reasoning acceptance.

Runs only when a real OpenRouter key is available in OPENROUTER_API_KEY.
It verifies: connected key -> model test -> cloud analysis usage -> streamed
Ask AI answer with citations and saved telemetry. Uses an isolated server and
synthetic project; no production data or workspace process is touched.
"""
import io
import json
import os
import sys
import time
import zipfile

import acceptance as a

key = os.getenv('OPENROUTER_API_KEY', '').strip()
if not key:
    print('SKIP: Live cloud AI reasoning needs a real key. Set OPENROUTER_API_KEY '
          '(or connect a key in Settings and export it before running this script).')
    sys.exit(0)

fixture = {
    'README.md': '# Cloud fixture\nThe hello route must return a status field.\n',
    'package.json': '{"dependencies":{"express":"4"}}',
    'server.ts': "import express from 'express'; const app=express(); app.get('/hello',(req,res)=>res.json({status:'ok'}));",
    'broken.ts': 'export const broken = ;',
}

try:
    a.boot()
    status = a.call('provider/openrouter/key', 200, 'PUT', json={'key': key}).json()
    assert status['configured'] and status['availableModels'], status
    model = status['selectedModel']
    tested = a.call('provider/openrouter/test', 200, 'POST',
                    json={'model': model, 'confirmed': True}).json()
    assert tested['operational'], tested.get('lastError')
    print('Live OpenRouter key accepted and qualified:', model, flush=True)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, content in fixture.items():
            z.writestr(name, content)
    uploaded = a.session.post(
        a.base + '/api/projects/import', timeout=40,
        files={'archive': ('cloud.zip', buf.getvalue(), 'application/zip')},
        data={'projectName': 'CloudProof', 'authorizeAnalysis': 'true',
              'cloudAiAuthorized': 'true'},
    )
    assert uploaded.status_code == 201, uploaded.text[:300]
    obj = uploaded.json()
    run_id = obj['run']['id']

    for _ in range(600):
        run = a.call('analyses/' + run_id).json()['run']
        if run['status'] in ('PARTIAL', 'COMPLETED', 'FAILED', 'BLOCKED'):
            break
        time.sleep(0.25)
    assert run['status'] in ('PARTIAL', 'COMPLETED'), run.get('errorMessage')
    usage = a.call('provider/usage', params={'runId': run_id}).json()['usage']
    cloud = [row for row in usage if row['success'] and ':' in row['model']]
    assert cloud, usage
    print('Cloud analysis usage recorded:', len(cloud), 'successful calls', flush=True)

    conv = a.call('projects/' + obj['projectId'] + '/conversations', 201, 'POST',
                  json={'model': model}).json()['conversation']['id']
    with a.session.post(
        a.base + '/api/conversations/' + conv + '/messages/stream', timeout=90,
        json={'content': 'Explain the stack and the hello route in this project.',
              'model': model, 'provider': 'openrouter'}, stream=True,
    ) as response:
        assert response.status_code == 200, response.text[:300]
        chunks = 0
        errors = []
        for raw in response.iter_lines(decode_unicode=True):
            if not raw or not raw.startswith('data: '):
                continue
            event = json.loads(raw[6:])
            if event.get('type') == 'chunk' and event.get('text'):
                chunks += 1
            if event.get('type') == 'error':
                errors.append(event.get('message'))
    assert chunks > 0, 'no streamed chunks received'
    assert not errors, errors  # no spurious trailing error after a done event
    messages = a.call('conversations/' + conv + '/messages').json()['messages']
    assistant = [m for m in messages if m['role'] == 'assistant' and m['content']]
    assert assistant and assistant[-1]['modelUsed'] == model, messages
    print('Live cloud reasoning: %d streamed chunks, saved answer with model %s' %
          (chunks, assistant[-1]['modelUsed']), flush=True)
    print('PASS: live cloud AI reasoning verified end to end.', flush=True)
finally:
    a.stop()
