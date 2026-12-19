"""Check catalog paths, the spoken script, timing and media before publication."""
import json
from pathlib import Path
import re
import subprocess

from narrate import script, fingerprint


def require(ok, name):
    if not ok:
        raise ValueError(name)


def main():
    items = json.loads(Path('briefs.json').read_text())
    index = json.loads(Path('audio/index.json').read_text())
    seen = set()
    for item in items:
        name = item['href']
        require(name not in seen and re.fullmatch(r'\d{4}-\d\d-\d\d-[a-z0-9-]+\.html', name),name)
        seen.add(name)
        page = Path(name)
        source = page.read_text()
        marked = 'data-say=' in source
        require(marked == (name in index), 'Missing narration or passages for '+name)
        if not marked:
            continue
        require('assets/listen.js' in source and 'assets/listen.css' in source,name)
        lines = script(page)
        info = index[name]
        mp3 = Path('audio', page.stem+'.mp3')
        require(info['script'] == fingerprint(lines), 'Stale recording for '+name)
        require(mp3.stat().st_size == info['bytes'], 'Truncated recording for '+name)
        starts, chapters = info['starts'], info['chapters']
        require(len(starts) == len(lines) and starts[0] == 0, name)
        require(all(a < b for a,b in zip(starts,starts[1:]+[info['duration']])), name)
        require([i for i,_ in chapters] == [i for i,(_,ch) in enumerate(lines) if ch], name)
        duration = float(subprocess.check_output(['ffprobe','-v','error','-show_entries',
            'format=duration','-of','csv=p=0',str(mp3)]))
        require(abs(duration-info['duration'])<0.25, 'Incorrect duration for '+name)
    require(index.keys() <= seen, 'Unknown brief in audio index')
    print(f'{len(seen)} articles, {len(index)} recordings verified')


if __name__ == '__main__':
    main()
