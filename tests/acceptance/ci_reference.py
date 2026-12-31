"""Read only a same-commit CI projection. Never extract a downloaded archive or run its contents."""
import base64
from hashlib import sha256
from io import BytesIO
import json
import math
import os
import re
import shutil
import subprocess
import zipfile

REPO = 'bensoncworkmail-maker/ODMS'
LIMIT = 24 * 1024 * 1024
VIEWS = {'home','compare','generator','map','strategy','results'}


def unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError('duplicate key')
    return obj


def loads(data):
    return json.loads(data, object_pairs_hook=unique)


def archive(data, digest=None):
    if len(data) > LIMIT or (digest is not None and digest != 'sha256:'+sha256(data).hexdigest()):
        raise ValueError('artifact size or checksum')
    with zipfile.ZipFile(BytesIO(data)) as z:
        candidates = [i for i in z.infolist() if i.filename.replace('\\','/').split('/')[-1]=='acceptance.json']
        if len(candidates) != 1 or len(z.infolist()) > 256:
            raise ValueError('expected one report')
        info = candidates[0]
        if (not re.fullmatch(r'(?:[0-9]{8}T[0-9]{12}Z/)?acceptance\.json',info.filename)
            or info.file_size > 1_000_000 or info.flag_bits & 1
            or info.compress_type not in (zipfile.ZIP_STORED,zipfile.ZIP_DEFLATED)):
            raise ValueError('unsafe report member')
        return loads(z.read(info))


def github(sha, api):
    if not re.fullmatch('[a-f0-9]{40}',sha):
        raise ValueError('invalid revision')
    query = f'actions/workflows/desktop-dev.yml/runs?event=push&head_sha={sha}&per_page=1'
    runs = loads(api(query))['workflow_runs']
    if not runs:
        return None
    run = runs[0]
    if (run['head_sha'] != sha or run['event'] != 'push' or run['repository']['full_name'] != REPO
        or run['path'] != '.github/workflows/desktop-dev.yml' or type(run['id']) is not int):
        raise ValueError('unexpected run')
    if run['status']!='completed' or run['conclusion']!='success':
        return None
    entries = loads(api(f"actions/runs/{run['id']}/artifacts"))['artifacts']
    hits = [v for v in entries if v['name']=='ODMS-acceptance-'+sha and v['expired'] is False]
    if not hits:
        return None
    if len(hits)!=1 or type(hits[0]['id']) is not int or not 0<hits[0]['size_in_bytes']<=LIMIT:
        raise ValueError('artifact identity or size')
    art=hits[0]
    if not re.fullmatch('sha256:[0-9a-f]{64}',art.get('digest') or ''):
        raise ValueError('missing artifact checksum')
    return archive(api(f"actions/artifacts/{art['id']}/zip"),art['digest'])


def api(endpoint):
    # GitHub CLI owns authentication. No credential prompt, token lookup, shell or arbitrary URL.
    env = dict(os.environ, GH_PROMPT_DISABLED='1', GH_NO_UPDATE_NOTIFIER='1')
    result = subprocess.run(['gh','api','--hostname','github.com',f'repos/{REPO}/{endpoint}'],
        stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env,timeout=25,check=True)
    if len(result.stdout)>LIMIT:
        raise ValueError('response too large')
    return result.stdout


def validate(ref):
    from native import SCENES
    from recovery import REQUIRED
    if not isinstance(ref,dict) or not isinstance(ref['checks'],dict):
        raise ValueError('bad reference')
    if (not REQUIRED<=ref['checks'].keys() or any(s not in ('PASS','NOT RUN','FAIL') for s in ref['checks'].values())
        or ref['status'] not in ('PASS','REVIEW') or ref['count']!=32
        or not isinstance(ref['sizes'],list) or any(type(i)!=int or not 0<=i<32 for i in ref['sizes'])
        or set(ref['views'])!=VIEWS or set(ref['native'])!=set(SCENES)
        or not re.fullmatch('[PRN]{200}',ref['items'])):
        raise ValueError('incomplete reference')
    if any(type(d) not in (int,float) or not 0<=d<=100 for d in ref['views'].values()):
        raise ValueError('invalid screen drift')
    for v in ref['native'].values():
        if not isinstance(v,dict) or not v.get('environment') or v['decision'] not in ('MATCH','MISSING','ENV DIFF','REVIEW'):
            raise ValueError('incomplete frame')
        if not all(type(n) in (int,float) and math.isfinite(n) for n in v['environment'][1:]):
            raise ValueError('bad native dimensions')
    return ref


def load_reference(meta, path, auto=False):
    from recovery import projection
    from visual import SIZES
    if 'ODMS_CI_REFERENCE' in os.environ:
        encoded=os.environ['ODMS_CI_REFERENCE']
        if len(encoded)>32000:
            raise ValueError('reference too large')
        return validate(loads(base64.b64decode(encoded,validate=True))), 'CMD / ENV'
    package = path.with_name('ODMS-acceptance-'+meta['revision']+'.zip')
    if path.is_file() or package.is_file():
        file=path if path.is_file() else package
        if file.is_symlink() or file.stat().st_size > (1_000_000 if file==path else LIMIT):
            raise ValueError('unsafe local file')
        data=file.read_bytes()
        doc,source=(loads(data),'JSON') if file==path else (archive(data),'ZIP')
    elif auto and not meta['dirty'] and shutil.which('gh') and os.getenv('ODMS_CI_FETCH','1')!='0':
        try:
            doc=github(meta['revision'],api)
        except (subprocess.SubprocessError,OSError):
            return None,'GITHUB UNAVAILABLE'
        if doc is None:
            return None,'NO SUCCESSFUL PUSH ARTIFACT'
        source='GITHUB PUSH'
    else:
        return None,'NONE'
    ids=[v['name'] for v in doc['checks']]
    if (len(set(ids))!=len(ids) or [v['id'] for v in doc['rows']] != [f'D{i:02}' for i in range(1,201)]
        or [v[:4] for v in doc['sizes']]!=[[*size,k] for size in SIZES for k in ('s1','s2','s0','generator')]):
        raise ValueError('incomplete or duplicate evidence')
    return validate(projection(doc)), source
