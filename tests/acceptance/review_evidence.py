"""Advisory comparison against RC28 push CI. Never used to approve or replace a baseline."""
import base64
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

from native import distance, SCENES
from visual import signature
from ci_reference import archive, VIEWS

CANDIDATE = Path(__file__).with_name('rc28-candidate.json')
ORIGIN = 'db4d35b981c5372602a27ee492034772d1046a69'
ENV_FIELDS = ['WebView2','DPI','zoom','width','height','rail','density','DPR']


def create_candidate(path):
    """Reproduce the committed comparison grids from the synthetic push artifact."""
    report=archive(path.read_bytes())
    if (report['revision']!=ORIGIN or report['mode']!='ci' or report['dirty'] is not False
        or report['status']=='FAIL' or set(report['native'])!=set(SCENES) or set(report['visual'])!=VIEWS):
        raise ValueError('expected RC28 CI evidence')
    native={}
    with ZipFile(path) as z:
        prefix=next(s for s in z.namelist() if s.endswith('/acceptance.json')).rsplit('/',1)[0]
        for k in SCENES:
            frame=report['native'][k]
            with z.open(prefix+'/'+k+'.png') as f, Image.open(f,formats=['PNG']) as im:
                if list(im.size)!=frame['size'] or im.width*im.height>24_000_000:
                    raise ValueError('invalid frame')
                native[k]=dict(size=frame['size'],environment=frame['environment'],
                    grid=base64.b64encode(signature(im.convert('RGB'))).decode())
    return dict(revision=ORIGIN,approved=False,native=native,
                web={k:v['grid'] for k,v in report['visual'].items()})


def env_diff(actual, ref):
    a,b=actual.get('environment') or [],ref.get('environment') or []
    mismatches=['size'] if actual.get('size')!=ref.get('size') else []
    if len(a)!=len(ENV_FIELDS) or len(b)!=len(ENV_FIELDS):
        return mismatches+['environment']
    return mismatches+[k for k,x,y in zip(ENV_FIELDS,a,b) if x!=y]


def advisory(meta, folder):
    ref=json.loads(CANDIDATE.read_bytes())
    if ref['revision']!=ORIGIN or ref['approved'] is not False:
        raise ValueError('unexpected reference')
    output=dict(revision=ORIGIN,approved=False,web={},native={})
    for k,v in meta['visual'].items():
        old=base64.b64decode(ref['web'][k],validate=True)
        new=base64.b64decode(v['grid'],validate=True)
        output['web'][k]=distance(new,old)
    for k,v in meta['native'].items():
        before=ref['native'][k]
        fields=env_diff(v,before)
        drift=None
        if not fields:
            with Image.open(folder/(k+'.png'),formats=['PNG']) as im:
                drift=distance(signature(im.convert('RGB')),base64.b64decode(before['grid'],validate=True))
        output['native'][k]=dict(fields=fields,drift=drift)
    return output


def tasks(meta):
    result=[]
    if meta['mode']=='local' and meta['comparison']!='MATCH':
        result.append(['CI',meta['comparison'],'核對同一提交的 push 紀錄、剪貼簿及原生環境。請勿使用 PR 暫時合併的版本。','F'])
    for k,v in sorted(meta['visual'].items(),key=lambda e:e[1]['drift'] or 0,reverse=True):
        if v['drift'] is None or v['drift']>3:
            result.append([k,'REVIEW','先與 RC28 實測對照，再覆核正式基準。維持 3% 門檻。','人工'])
    for key in meta['releasePending']:
        desc={'Oracle 19c':'另行獲准後，在唯讀 DEV 與 UAT 檢查隔離、斷線與逾時。',
              'Windows DPI':'在實體多螢幕核對 100%、125% 及 150% 縮放。',
              'Stable':'核對簽章、乾淨 VM 安裝及復原。'}
        result.append([key,'NOT RUN',desc[key],'獨立驗收'])
    return result


if __name__=='__main__':
    import sys
    print(json.dumps(create_candidate(Path(sys.argv[1])),indent=1))
