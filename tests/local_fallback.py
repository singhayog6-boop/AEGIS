"""With no cloud provider, analysis runs entirely through the local Ollama model."""
import io, os, time, zipfile
import acceptance as a

os.environ['AEGIS_LOCAL_REVIEW_MODEL'] = 'qwen3.5:4b'
files = {
    'README.md': '# Tasks\nOnly the owner can see a task.\n',
    'package.json': '{"dependencies":{"express":"4"}}',
    'server.ts': "import express from 'express'; import {load} from './service'; const app=express(); app.get('/api/tasks',load);",
    'service.ts': "export const load=(req,res)=>res.json(db.prepare('SELECT * FROM tasks WHERE owner=?').all(req.user.id));",
}
try:
    a.boot()
    status = a.call('provider/openrouter/status').json()
    assert not status['configured'], status
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for k, v in files.items():
            z.writestr(k, v)
    upload = a.session.post(a.base + '/api/projects/import', timeout=40,
        files={'archive': ('local.zip', buf.getvalue(), 'application/zip')},
        data={'projectName': 'LocalFallback', 'authorizeAnalysis': 'true',
              'cloudAiAuthorized': 'true'})
    assert upload.status_code == 201, upload.text[:300]
    rid = upload.json()['run']['id']
    for _ in range(1200):
        run = a.call('analyses/' + rid).json()['run']
        if run['status'] in ('PARTIAL', 'COMPLETED', 'FAILED', 'BLOCKED'):
            break
        time.sleep(0.25)
    assert run['status'] in ('PARTIAL', 'COMPLETED'), run.get('errorMessage')
    usage = a.call('provider/usage', params={'runId': rid}).json()['usage']
    local = [row for row in usage if row['model'].startswith('local/') and row['success']]
    assert local, usage
    responsibilities = [row['responsibility'] for row in local]
    assert 'project_understanding' in responsibilities, responsibilities
    print('Local model used for:', ', '.join(sorted(set(responsibilities))), flush=True)
    print('Run status:', run['status'], '| department gate:',
          [n for n in run['coverageNotes'] if 'gate' in n], flush=True)
finally:
    a.stop()
