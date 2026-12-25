"""Opt-in roles: the server enforces least privilege per route, not the UI."""
import io
import zipfile
import acceptance as a

def token(user):
    return a.call('auth/login', method='POST', json={'username': user, 'password': 'longpassword1'}).json()['token']

try:
    a.boot()
    assert a.call('auth/status').json()['enabled'] is False
    a.call('auth/setup', method='POST', json={'username': 'boss', 'password': 'longpassword1'})
    admin = {'x-aegis-token': token('boss')}
    for name, role in [('cust', 'operator'), ('part', 'viewer'), ('ana', 'analyst')]:
        a.call('auth/users', method='POST', json={'username': name, 'password': 'longpassword1', 'role': role}, headers=admin)
    users = {name: {'x-aegis-token': token(name)} for name in ['cust', 'part', 'ana']}

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('package.json', '{"dependencies":{"express":"4"}}')
        z.writestr('server.ts', "import express from 'express';const app=express();app.get('/x',(q,s)=>s.json({id:q.query.id}));")
    obj = a.call('projects/import', 201, 'POST',
                 files={'archive': ('role.zip', buf.getvalue(), 'application/zip')},
                 data={'projectName': 'RoleProject', 'authorizeAnalysis': 'true'},
                 headers=users['cust']).json()
    pid = obj['projectId']

    # Viewer: reads, cannot write anything.
    a.call('projects', headers=users['part'])
    a.call('projects/import', 403, 'POST', files={'archive': ('x.zip', b'x', 'application/zip')},
           data={'projectName': 'x', 'authorizeAnalysis': 'true'}, headers=users['part'])
    a.call('projects/' + pid + '/baseline', 403, 'POST',
           json={'fingerprint': 'a' * 64, 'kind': 'accepted_risk', 'reason': 'Triage test', 'author': 'part'},
           headers=users['part'])

    # Analyst: reads every project, may triage, cannot upload or change settings.
    a.call('projects', headers=users['ana'])
    a.call('projects/' + pid + '/baseline', method='POST',
           json={'fingerprint': 'a' * 64, 'kind': 'accepted_risk', 'reason': 'Triage test', 'author': 'an'},
           headers=users['ana'])
    a.call('projects/import', 403, 'POST', files={'archive': ('x.zip', b'x', 'application/zip')},
           data={'projectName': 'x', 'authorizeAnalysis': 'true'}, headers=users['ana'])
    a.call('settings', 403, 'PATCH', json={}, headers=users['ana'])

    # Operator: writes projects, cannot manage users or settings.
    a.call('settings', 403, 'PATCH', json={}, headers=users['cust'])
    a.call('auth/users', 403, 'POST', json={'username': 'x', 'password': 'longpassword1', 'role': 'viewer'}, headers=users['cust'])

    # Admin: full control.
    a.call('auth/users', method='POST', json={'username': 'extra', 'password': 'longpassword1', 'role': 'viewer'}, headers=admin)
    print('Role matrix enforced live: viewer read-only, analyst triage-only, operator write, admin control', flush=True)
finally:
    a.stop()
