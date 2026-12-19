"""Render the marked passages in one or more catalog articles. Run from the repo root."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.request

from lxml import html
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ort.disable_telemetry_events()
RATE = 24000
MODEL_FILES = {
    'kokoro-v1.0.onnx': '7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5',
    'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}
AUDIO = Path('audio')
VOICE = 'af_heart'
SPOKEN = {
    'tools/list': 'tools list', 'tools/call': 'tools call', 'SHACL': 'shackle',
    'APIM': 'A P I M', 'FastAPI': 'Fast API', 'OpenAPI': 'Open API',
    'AI': 'A I', 'LLMs': 'L L Ms', 'LLM': 'L L M', 'RDF': 'R D F', 'SDK': 'S D K',
    'MCP': 'M C P', 'RAG': 'rag', 'PostgreSQL': 'Postgres', 'Neo4j': 'Neo four jay',
    'AKS': 'A K S', 'AWS': 'A W S', 'KPI': 'K P I', 'OTLP': 'O T L P',
    'JSON': 'Jason', 'Node.js': 'Node J S', 'pySHACL': 'pie shackle',
    'StrategyOps': 'Strategy Ops', 'RDFLib': 'R D F lib', 'OpenTelemetry': 'Open Telemetry',
    'pp': 'percentage points', '429': 'four twenty nine', '403': 'four oh three',
}
TOKENS = re.compile(r'\b(?:' + '|'.join(map(re.escape, SPOKEN)) + r')\b')


def clean(text):
    text = re.sub(r'\[\d+\]', '', text).replace('½','one half').replace('×',' times ')
    text = re.sub(r' +([.,:?!])', r'\1', text)
    text = TOKENS.sub(lambda m: SPOKEN[m[0]], text)
    text = text.replace('_', ' ').replace('→', ', then ').replace('“', '').replace('”', '')
    return ' '.join(text.split()).strip()


def script(path):
    root = html.parse(str(path), html.HTMLParser(encoding='utf-8'))
    lines = []
    for node in root.xpath('//*[@data-say]'):
        if node.xpath('ancestor::*[@data-say]'):
            raise ValueError('Do not nest data-say passages')
        visible = ' '.join(' '.join(node.itertext()).split())
        raw = node.get('data-say') or visible
        text = clean(raw)
        if not text or (node.tag in ('pre','figure','table','svg') and not node.get('data-say')):
            raise ValueError(f'Write a spoken description at {path}:{node.sourceline}')
        name = node.get('data-chapter') or ('Opening' if node.tag == 'h1' else visible if node.tag == 'h2' else '')
        lines.append((text, name))
    if not lines or lines[0][1] != 'Opening' or len(lines) < 3:
        raise ValueError(f'Mark the title and article passages with data-say in {path}')
    return lines


def prepare(folder):
    """Cache the official v1.0 weights. Verify them before loading with ONNX."""
    folder.mkdir(exist_ok=True, parents=True)
    base = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
    for name, digest in MODEL_FILES.items():
        if (folder/name).exists():
            continue
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            dest = Path(tmp)/name
            urllib.request.urlretrieve(base+name, dest)
            with dest.open('rb') as source:
                if hashlib.file_digest(source, 'sha256').hexdigest() != digest:
                    raise ValueError(f'Unexpected download: {name}')
            dest.replace(folder/name)


def fingerprint(lines):
    return hashlib.sha256(json.dumps([VOICE,lines],ensure_ascii=False).encode()).hexdigest()


def engine(folder, threads):
    for name, digest in MODEL_FILES.items():
        with (folder/name).open('rb') as src:
            if hashlib.file_digest(src, 'sha256').hexdigest() != digest:
                raise ValueError(f'Unexpected model file: {name}')
    opt = ort.SessionOptions()
    opt.intra_op_num_threads = threads
    opt.inter_op_num_threads = 1
    opt.log_severity_level = 3
    opt.enable_cpu_mem_arena = False
    opt.add_session_config_entry('session.intra_op.allow_spinning', '0')
    session = ort.InferenceSession(str(folder/'kokoro-v1.0.onnx'), sess_options=opt,
                                   providers=['CPUExecutionProvider'])
    return Kokoro.from_session(session, str(folder/'voices-v1.0.bin'))


def pieces(model, text):
    # Prefer sentence and word boundaries. Check phoneme length too, especially for IDs.
    def split(chunk):
        phones = model.tokenizer.phonemize(chunk, 'en-us')
        phones = phones.replace('pˈoʊstɡɚz','pˈoʊstɡɹɛs').replace('ˈaɪdmpoʊtənsi','ˌaɪdəmpˈoʊtənsi')
        if len(phones) < 460:
            if phones.strip():
                yield phones
        else:
            cuts = [i for i,x in enumerate(chunk) if x==' ']
            if not cuts:
                raise ValueError('Use a spoken description for a long identifier')
            mid = min(cuts,key=lambda i: abs(i-len(chunk)/2))
            yield from split(chunk[:mid])
            yield from split(chunk[mid+1:])
    group = ''
    for sentence in re.split(r'(?<=[.!?]) +', text):
        if group and len(group)+len(sentence)>240:
            yield from split(group)
            group = ''
        group = (group+' '+sentence).strip()
    yield from split(group)


def render(path, lines, model, workers):
    style = model.get_voice_style(VOICE)
    jobs = [(i, ph, .955 if name else 1.005) for i,(text,name) in enumerate(lines)
            for ph in pieces(model,text)]
    if set(i for i,_,_ in jobs) != set(range(len(lines))):
        raise ValueError('A passage produced no speech')

    def synth(job):
        i, ph, pace = job
        y, rate = model.create(ph,voice=style,speed=pace,is_phonemes=True,trim=False)
        audible = np.flatnonzero(np.abs(y)>.004)
        if rate!=RATE or not len(audible) or not np.isfinite(y).all():
            raise ValueError(f'Invalid audio at passage {i}')
        y = y[max(0,audible[0]-1680):audible[-1]+2400].copy()
        if len(y)<1000:
            raise ValueError(f'Short audio at passage {i}')
        y[:200] *= np.linspace(0,1,200)
        y[-350:] *= np.linspace(1,0,350)
        y *= np.clip(.122/np.sqrt(np.mean(y**2)),.84,1.27)
        return i,y

    print('Rendering',path,len(lines),'passages',len(jobs),'segments', flush=True)
    with tempfile.TemporaryDirectory(dir=AUDIO) as folder:
        wav = Path(folder)/'speech.f32'
        marks = []
        with ThreadPoolExecutor(workers) as pool, wav.open('wb') as output:
            last = -1
            for i,y in pool.map(synth,jobs):
                gap = .15 if last<0 else .25 if i==last else .89 if lines[i][1] else .59 if lines[last][1] else .46
                output.write(bytes(round(RATE*gap)*4))
                if i!=last:
                    marks.append(round(max(0,output.tell()/4/RATE-.05),3) if i else 0)
                y.astype('<f4').tofile(output)
                last = i
            output.write(bytes(round(RATE*.85)*4))
            duration = round(output.tell()/4/RATE,3)
        mp3 = Path(folder)/'episode.mp3'
        subprocess.run(['ffmpeg','-nostdin','-v','error','-f','f32le','-ar',str(RATE),'-ac','1',
                        '-i',str(wav),'-metadata','title='+lines[0][0],'-metadata','artist=Tech Briefs',
                        '-af','highpass=f=55,alimiter=limit=0.83:attack=5:release=70:level=false:latency=true',
                        '-c:a','libmp3lame','-b:a','64k',str(mp3)],check=True)
        subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-i',str(mp3),'-f','null','-'],check=True)
        info = {'duration':duration,'starts':marks,'chapters':[[i,name] for i,(_,name) in enumerate(lines) if name]}
        # Git publishes the MP3 and the matching timestamps in one tree.
        info['script'] = fingerprint(lines)
        info['bytes'] = mp3.stat().st_size
        index = AUDIO/'index.json'
        data = json.loads(index.read_text()) if index.exists() else {}
        data[path.name] = info
        meta = Path(folder)/'index.json'
        meta.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True)+'\n')
        mp3.replace(AUDIO/(path.stem+'.mp3'))
        meta.replace(index)
        print('Ready',path,duration,'seconds',flush=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('files', nargs='*', type=Path)
    cli.add_argument('--models',type=Path,default=Path('.models'))
    cli.add_argument('--workers',type=int,default=2)
    cli.add_argument('--threads',type=int,default=2)
    cli.add_argument('--preview',action='store_true')
    cli.add_argument('--missing', action='store_true', help='Only process new or changed marked briefs')
    cli.add_argument('--prepare', action='store_true', help='Download and verify missing model files')
    args = cli.parse_args()
    if not args.files and not args.missing and not args.prepare:
        cli.error('Provide a dated filename or --missing')
    if args.prepare:
        prepare(args.models)
    catalog = {r['href'] for r in json.loads(Path('briefs.json').read_text())}
    AUDIO.mkdir(exist_ok=True)
    model = None
    index_path = AUDIO/'index.json'
    index = json.loads(index_path.read_text()) if index_path.exists() else {}
    paths = args.files or (sorted(map(Path,catalog)) if args.missing else [])
    for path in paths:
        if str(path) not in catalog or not re.fullmatch(r'\d{4}-\d\d-\d\d-[a-z0-9-]+\.html',str(path)):
            raise ValueError(f'Unknown brief: {path}')
        if args.missing and 'data-say=' not in path.read_text():
            continue  # Historical, text-only edition.
        lines = script(path)
        meta = index.get(path.name,{})
        mp3 = AUDIO/(path.stem+'.mp3')
        if (args.missing and meta.get('script')==fingerprint(lines) and
                len(meta.get('starts',[]))==len(lines) and mp3.is_file() and
                mp3.stat().st_size==meta.get('bytes')):
            print('Up to date:', path)
            continue
        if args.preview:
            for i,(line,_) in enumerate(lines):
                print(i,line)
            continue
        if model is None:
            model = engine(args.models,args.threads)
        render(path,lines,model,args.workers)


if __name__ == '__main__':
    main()
