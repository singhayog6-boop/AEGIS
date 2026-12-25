"""A key entered once in Settings stays active across a server restart.

Keys are validated against OpenRouter now, so this suite needs a real key and
skips without one (it is a live-provider suite, not part of CI)."""
import os
import sys
import tempfile
from pathlib import Path
import acceptance as a

root = Path(tempfile.mkdtemp(prefix='aegis-persist-'))
a.root = root
key = os.getenv('OPENROUTER_API_KEY', '').strip()
if not key:
    print('SKIP: provider persistence needs a real OPENROUTER_API_KEY.')
    sys.exit(0)

try:
    a.boot()
    first = a.call('provider/openrouter/key', 200, 'PUT', json={'key': key}).json()
    assert first['configured'] and first['operational'], first
    assert first['selectedModel'], first
    print('Connected:', first['selectedModel'], 'operational=', first['operational'], flush=True)

    a.stop()
    a.boot()
    second = a.call('provider/openrouter/status').json()
    assert second['configured'] and second['operational'], second
    assert second['selectedModel'] == first['selectedModel'], (first, second)
    assert second['availableModels'], second
    print('After restart:', second['selectedModel'], 'operational=', second['operational'],
          'models=', len(second['availableModels']), flush=True)

    a.call('provider/openrouter/key', 200, 'DELETE')
    third = a.call('provider/openrouter/status').json()
    assert not third['configured'], third
    print('Disconnect clears persistence.', flush=True)
finally:
    a.stop()
