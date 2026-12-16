"""Small shared I/O routines for a validated, offline snapshot."""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile
from time import sleep
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'web' / 'data'
CONFIG = json.loads((ROOT / 'config.json').read_text())


def fetch(url):
    for attempt in range(3):
        try:
            request = Request(url, headers={'User-Agent': 'CoolCode regional tables (https://coolcode.ca/)'})
            with urlopen(request, timeout=65) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def publish(groups):
    """Validate every group before replacing any file. CI commits them together."""
    DATA.mkdir(exist_ok=True)
    index = {'checked_at': datetime.now(timezone.utc).isoformat(timespec='seconds'), 'count': 0, 'groups': {}}
    for key, group in groups.items():
        path = DATA / (key + '.json')
        if path.exists():
            previous = json.loads(path.read_text())
            if not previous['periods'].keys() <= group['periods'].keys():
                raise ValueError(f'Historical periods missing for {key}')
            for code, prior in previous['areas'].items():
                current = group['areas'].get(code)
                if current is None:
                    raise ValueError(f'Missing area {key} / {code}')
                # Old editions recorded only the label. Each new download
                # also preserves the source series IDs for subsequent checks.
                if (prior['name'] != current['name']
                        or prior.get('dguid') and prior['dguid'] != current['dguid']
                        or not prior.get('vectors', {}).items() <= current['vectors'].items()):
                    raise ValueError(f'Review changed area or series identity for {key} / {code}')
        count = sum(len(a['rows']) for a in group['areas'].values())
        index['count'] += count
        index['groups'][key] = {'count': count, 'areas': len(group['areas']), 'periods': len(group['periods']),
                                'latest': max(group['periods']), 'label': group['periods'][max(group['periods'])]}
    for name, data in {**groups, 'index': index}.items():
        with NamedTemporaryFile('w', dir=DATA, delete=False, encoding='utf8') as out:
            json.dump(data, out, ensure_ascii=False, separators=(',', ':'), allow_nan=False)
            out.write('\n')
        os.replace(out.name, DATA / (name + '.json'))
    print(json.dumps(index, ensure_ascii=False))
