"""Compare generated prompt content across three independent analysis runs.

Run-specific IDs, timestamps and hashes are normalized; the evidence-driven
body must remain identical for the same synthetic archive.
"""
import os
os.environ['AEGIS_LOCAL_REVIEW_MODEL'] = ''  # deterministic backend prompts only
import io
import re
import time
import zipfile

import acceptance as a

fixture = {
    'README.md': '# Prompt fixture\nThe hello route must preserve the response contract.\n',
    'package.json': '{"dependencies":{"express":"4"}}',
    'server.ts': "import express from 'express'; const app=express(); app.get('/hello',(req,res)=>res.json({status:'ok'}));",
    'src/App.tsx': "export function App(){return <div>hello</div>}",
    'broken.ts': 'export const broken = ;',
}

NORMALIZE = [
    (re.compile(r'\b(run|snp|prj|cnv|msg|ins|mu)_[a-f0-9]+'), r'\1_ID'),
    (re.compile(r'\bEV-[A-F0-9]+'), 'EV_ID'),
    (re.compile(r'\b(fnd|evd|cap)[_-][A-Fa-f0-9]+'), r'\1_ID'),
    (re.compile(r'\b[a-f0-9]{40,64}\b'), 'HASH'),
    (re.compile(r'\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?'), 'TIME'),
]


def normalized(text):
    for pattern, replacement in NORMALIZE:
        text = pattern.sub(replacement, text)
    return '\n'.join(line.strip() for line in text.splitlines() if line.strip())


def run_once(index):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        for name, content in fixture.items():
            z.writestr(name, content)
    obj = a.session.post(
        a.base + '/api/projects/import', timeout=40,
        files={'archive': ('prompt.zip', buf.getvalue(), 'application/zip')},
        data={'projectName': 'PromptProof', 'authorizeAnalysis': 'true'},
    )
    assert obj.status_code == 201, obj.text[:300]
    run_id = obj.json()['run']['id']
    for _ in range(600):
        run = a.call('analyses/' + run_id).json()['run']
        if run['status'] in ('PARTIAL', 'COMPLETED', 'FAILED', 'BLOCKED'):
            break
        time.sleep(0.25)
    assert run['status'] in ('PARTIAL', 'COMPLETED'), run.get('errorMessage')
    prompts = a.call('analyses/' + run_id + '/prompts').json()['prompts']
    assert len(prompts) == 2, prompts
    return {p['promptType']: normalized(p['content']) for p in prompts}


try:
    a.boot()
    runs = [run_once(i) for i in range(3)]
    for kind in ('REMEDIATION_DYNAMIC', 'UPGRADE_DYNAMIC'):
        values = [run[kind] for run in runs]
        if len(set(values)) != 1:
            first = values[0].splitlines()
            for other in values[1:]:
                for line_a, line_b in zip(first, other.splitlines()):
                    if line_a != line_b:
                        print('DIFF', kind, repr(line_a[:200]), '!=', repr(line_b[:200]))
                        break
        assert len(set(values)) == 1, (kind, [len(v) for v in values])
        assert 'hello route must preserve the response contract' in values[0]
        assert 'Route and business-rule verification' in values[0]
    print('Prompt content identical across 3 independent runs after ID/timestamp normalization.')
finally:
    a.stop()
