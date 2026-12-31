"""Check approved files separately from the advisory RC28 push comparison."""
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile

from PIL import Image

from native import distance, measurement, SCENES
from visual import signature
from ci_reference import archive, loads, VIEWS, valid_frame

CANDIDATE = Path(__file__).with_name('rc28-candidate.json')
ORIGIN = 'db4d35b981c5372602a27ee492034772d1046a69'
ENV_FIELDS = ['WebView2','DPI','zoom','width','height','rail','density','DPR']
BASELINE_BUILD = 'dbc3f55cb2bf80dd5bacfe4b829003199122a05d'
REVIEW_ARCHIVE = 'sha256:3ad8fc683fd251e19d7d30a607e29bd3271ca53fb3566b28b371b6127dbe66d6'
LEGACY_BUILD = '2978d8665b4d71b5398574c8fed8d907d5450f4e'
# Recorded after checking the original Windows artifact. Updating the source
# manifest alone must not approve a new baseline or alter the reference viewport.
BASELINES = {
    'layout.json':'4f8bf27d641c9f1afcdc0f2491311a174a24a89d065c1562b3e106ffcefc63f7',
    'native-reference.json':'49f696bf23b89822d21a531444050b1b415cec8a75edd5ca26ce7501932206d7',
}


def reference_id():
    return sha256(json.dumps(BASELINES,sort_keys=True).encode('ascii')).hexdigest()


def audit_ok(audit):
    return (isinstance(audit,dict) and audit.get('reference')==reference_id()
            and all(audit.get(k) is True for k in ('web','native','diagnostics')))


def verify_measurements(meta, folder):
    """Recompute from this run only. Do not use a previous report or a candidate as a reference."""
    result=dict(reference=reference_id(),web=False,native=False,diagnostics=False)
    here=Path(__file__).parent
    try:
        layout=loads((here/'layout.json').read_bytes())
        views=meta['visual']
        result['web']=set(views)==VIEWS and all(
            distance(base64.b64decode(v['grid'],validate=True),base64.b64decode(layout[k],validate=True))
            ==v['drift'] for k,v in views.items())
        frames=meta['native']
        if (set(frames)!=set(SCENES) or set(meta['nativePng'])!=set(SCENES)
                or not all(valid_frame(v) for v in frames.values())):
            return result
        reference=loads((here/'native-reference.json').read_bytes())
        grids={}
        for k in SCENES:
            v=frames[k]
            file=folder/(k+'.png')
            if file.is_symlink() or file.stat().st_size>8_000_000:
                return result
            raw=file.read_bytes()
            if sha256(raw).hexdigest()!=meta['nativePng'][k]:
                return result
            with Image.open(BytesIO(raw),formats=['PNG']) as im:
                if list(im.size)!=v['size'] or im.width*im.height>24_000_000 or im.n_frames!=1:
                    return result
                grids[k]=signature(im.convert('RGB'))
            decision,drift=measurement(reference,k,v['size'],v['environment'],grids[k])
            if k=='reopen':
                if env_diff(v,frames['narrow']):
                    decision='ENV DIFF'
                    if 'repeat' in v:
                        return result
                else:
                    repeat=distance(grids['narrow'],grids[k])
                    if type(v.get('repeat')) not in (float,int) or v['repeat']!=repeat:
                        return result
                    if repeat>3:
                        decision='REVIEW'
            if (decision,drift)!=(v['decision'],v['drift']):
                return result
        result['native']=True
        d=meta['nativeDiagnostics']
        checks={c['name']:c['status'] for c in meta['checks']}
        steps=[step for step,_ in d['steps']]
        clip=d['clipboard']
        clip_steps=[k for k in steps if k.startswith('clipboard-')]
        expected=['clipboard-policy','clipboard-guard']
        if clip=='PASS':
            expected+=['clipboard-roundtrip']
        result['diagnostics']=(
            d['stage']=='complete' and steps[-1]=='complete' and d['status']==d['category']=='PASS'
            and (clip_steps==expected or (clip=='CHANGED' and clip_steps==expected+['clipboard-roundtrip']))
            and not any(f in d for f in ('exception','timeout','missing'))
            and all(d[k]==meta[k] for k in ('mode','version','revision'))
            and {'host-policy','draft-guard','clipboard-policy','clipboard-guard',
                 'workspace-isolation','verify-settings'}<=set(steps)
            and d['captures']==list(SCENES) and d['views']==[[k,*frames[k]['environment'][1:]] for k in SCENES]
            and all(d['runtime']==frames[k]['environment'][0] for k in SCENES)
            and checks['WPF / WebView2']=='PASS'
            and ((checks['Windows DDL Clipboard']=='PASS' and clip=='PASS' and 'clipboard-roundtrip' in steps)
                 or (checks['Windows DDL Clipboard']=='NOT RUN' and clip in ('OCCUPIED','CHANGED'))))
    except (ValueError,TypeError,KeyError,AttributeError,IndexError,OverflowError,OSError,
            Image.DecompressionBombError,SyntaxError,RecursionError):
        # Report only which stage was verified. No paths or raw clipboard data.
        pass
    return result


def baseline_review(meta, folder=Path(__file__).parent):
    changed=[]
    for name,expected in BASELINES.items():
        path=folder/name
        try:
            valid=(not path.is_symlink() and path.stat().st_size<100_000
                   and sha256(path.read_bytes()).hexdigest()==expected)
        except OSError:
            valid=False
        if not valid:
            changed.append(name)
    web={}
    for k in sorted(VIEWS):
        value=meta.get('visual',{}).get(k,{}).get('drift')
        if type(value) not in (int,float) or not 0<=value<=3:
            web[k]='REVIEW' if value is not None else 'MISSING'
    native={}
    for k in SCENES:
        scene=meta.get('native',{}).get(k)
        if not scene:
            native[k]='NO CAPTURE'
            continue
        if scene.get('decision')!='MATCH':
            native[k]=scene.get('decision','MISSING')
        elif k=='reopen' and (type(scene.get('repeat')) not in (int,float) or not 0<=scene['repeat']<=3):
            native[k]='REVIEW'
    return dict(build=BASELINE_BUILD,legacyBuild=LEGACY_BUILD,
                webSources={k:LEGACY_BUILD if k=='compare' else BASELINE_BUILD for k in sorted(VIEWS)},
                intact=not changed,changedFiles=changed,
                threshold=3,webReview=web,nativeReview=native)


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


def verify_source(path, source):
    """Read-only provenance check. Use the approved profiles, never write new ones."""
    if source not in ('ci','local') or path.stat().st_size>24*1024*1024:
        raise ValueError('Unexpected RC28.2 source')
    data=path.read_bytes()
    doc=archive(data,REVIEW_ARCHIVE if source=='ci' else None)
    if (doc['revision']!=BASELINE_BUILD or doc['version']!='3.1.0-rc.28.2'
            or doc['mode']!=source or doc['dirty'] is not False or doc['status'] not in ('REVIEW','PASS')
            or not baseline_review(doc)['intact']):
        raise ValueError('Unexpected source identity or formal baseline changes')
    here=Path(__file__).parent
    if source=='ci':
        web=loads((here/'layout.json').read_bytes())
        if any(doc['visual'][k]['grid']!=web[k] for k in VIEWS-{'compare'}):
            raise ValueError('WebUI source mismatch')
    profiles=loads((here/'native-reference.json').read_bytes())['profiles']
    with ZipFile(BytesIO(data)) as z:
        prefix=next(s for s in z.namelist() if s.endswith('acceptance.json'))[:-len('acceptance.json')]
        for k in SCENES:
            frame=doc['native'][k]
            key=json.dumps([k,*frame['size'],frame['environment']],separators=(',',':'))
            entry=profiles[key]
            name=prefix+k+'.png'
            members=[m for m in z.infolist() if m.filename==name]
            if (entry.get('source')!=source or entry.get('build')!=BASELINE_BUILD
                    or len(members)!=1 or members[0].file_size>8_000_000):
                raise ValueError('Unexpected source or PNG')
            raw=z.read(members[0])
            if sha256(raw).hexdigest()!=entry['imageSha256']:
                raise ValueError('PNG source mismatch')
            with Image.open(BytesIO(raw),formats=['PNG']) as im:
                if list(im.size)!=frame['size'] or signature(im.convert('RGB'))!=base64.b64decode(entry['grid'],validate=True):
                    raise ValueError('Native grid mismatch')


def tasks(meta):
    result=[]
    if not audit_ok(meta.get('evidenceAudit')):
        result.append(['驗收證據','BLOCKED','核對本輪亮度網格、原生 PNG、重開結果及診斷，再完整驗收。','F'])
    if not meta['baselineReview']['intact']:
        result.append(['正式基準','BLOCKED','檔案與已覆核版本不同，請核對原始基準及批准紀錄。','人工'])
    if not meta['inventoryValid']:
        result.append(['驗收清單','BLOCKED','核對 D01–D200 的編號、順序和 32 組畫面尺寸。','F'])
    if meta.get('clipboardGuard'):
        if meta.get('comparison')=='PROTECTED SKIP' and meta.get('environmentStatus') in ('APPROVED','APPROVED VARIANT'):
            result.append(['剪貼簿','NOT RUN','使用同一固定版 CMD 與 Windows 帳戶，於空白工作階段選 B 獨立補驗。','B'])
        else:
            result.append(['剪貼簿','NOT RUN','保留剪貼簿內容。請先排除其他差異再完整驗收。','F'])
    if meta['mode']=='local' and meta['comparison'] not in ('MATCH','APPROVED VARIANT','PROTECTED SKIP'):
        state=meta['comparison']
        detail={
            'ENV DIFF':('請用符合完整核准條件的 Windows 環境選 F。使用固定版 CMD 時可在專用 VM 選 V，無須降級系統 WebView2。'
                        if any('WebView2' in fields for fields in meta['nativeChanges'].values())
                        else '請核對實際視窗、側欄、密度、DPI、縮放及 DPR。請勿裁切或拉伸畫面。'),
            'DIFF':'先逐項檢查測試與畫面差異，環境變更不會排除其他差異。',
            'MISSING':'確認同一提交的成功 push 紀錄及存取權。',
        }.get(state,'停止放行。核對同一提交的 push 紀錄，請勿使用 PR 暫時合併的版本。')
        result.append(['CI',state,detail,'F'])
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
    if sys.argv[1:2]==['--verify-rc282']:
        verify_source(Path(sys.argv[2]),'ci')
        if len(sys.argv)>3:
            verify_source(Path(sys.argv[3]),'local')
        print('Verified RC28.2 source against approved profiles. No files changed.')
    else:
        print(json.dumps(create_candidate(Path(sys.argv[1])),indent=1))
