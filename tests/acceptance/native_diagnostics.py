"""Allowlisted diagnostics from the isolated WebView2 test process only."""
import base64
import io
import json
import re
import zipfile

from PIL import Image
from native import SCENES

STEPS=set('''runtime legacy first-window restore-settings startup host-policy resize draft-guard batch
zoom-125 zoom-150 zoom-100 clipboard-policy foreground handoff restore-focus clipboard-guard
clipboard-roundtrip open-templates open-explorer explorer-dialog open-generator open-paste
close-paste workspace-isolation close-window verify-settings complete'''.split())
STEPS.update(prefix+name for prefix in ('view-','capture-') for name in SCENES)
TYPES=set('''InvalidOperationException TimeoutException COMException ArgumentException IOException
UnauthorizedAccessException TaskCanceledException ObjectDisposedException WebView2RuntimeNotFoundException
ExternalException JsonException NullReferenceException'''.split())
CLIP={'WPF Clipboard NOT RUN (occupied)':'OCCUPIED',
      'WPF Clipboard NOT RUN (changed)':'CHANGED',
      'WPF Clipboard PASS (5 synthetic definitions)':'PASS'}


def parse(log):
    d=dict(runtime='unknown',stage='runtime',steps=[],views=[],captures=[],clipboard='NOT RUN')
    for line in log.splitlines():
        if line in CLIP:
            d['clipboard']=CLIP[line] if d['clipboard']=='NOT RUN' else 'INVALID'
        elif line=='RUNTIME_MISSING':
            d['missing']=True
        elif line=='TimeoutExpired':
            d['timeout']=True
        elif line.startswith('CAPTURE '):
            name=line.split(' ',2)[1]
            if name in SCENES and name not in d['captures']:
                d['captures'].append(name)
        elif len(line)>240:
            continue
        elif m:=re.fullmatch(r'Runtime (\d{1,5}(?:\.\d{1,5}){3})(?: (?:beta|dev|canary))?',line):
            d['runtime']=m[1] if d['runtime']=='unknown' and line=='Runtime '+m[1] else 'INVALID'
        elif m:=re.fullmatch(r'STEP ([a-z0-9-]+) (\d{1,8})',line):
            if m[1] in STEPS and len(d['steps'])<96:
                d['stage']=m[1]
                d['steps'].append([m[1],int(m[2])])
        elif m:=re.fullmatch(r'FAULT ([a-z0-9-]+) (\w+) ([0-9A-F]{8}) (\d{1,6})',line):
            if m[1] in STEPS:
                d.update(stage=m[1],exception=m[2] if m[2] in TYPES else 'Exception',
                         hresult=m[3],line=int(m[4]))
        elif m:=re.fullmatch(r'VIEW ([a-z]+) ([\d.]+) ([\d.]+) (\[[\d., ]+\])',line):
            if m[1] not in SCENES or len(d['views'])>=8:
                continue
            try:
                values=[float(m[2]),float(m[3]),*json.loads(m[4])]
                if len(values)==7 and all(0<=x<=100000 for x in values):
                    d['views'].append([m[1],*values])
            except (ValueError,TypeError):
                pass
    return d


def classify(d,status):
    if d.get('missing'):
        return 'RUNTIME_MISSING'
    if d.get('timeout') or d.get('exception')=='TimeoutException':
        return 'TIMEOUT'
    if status!='FAIL':
        return status
    stage=d['stage']
    if stage in ('foreground','handoff','restore-focus'):
        return 'FOCUS'
    if stage in ('host-policy','draft-guard','clipboard-policy'):
        return 'SAFETY_CHECK'
    if stage.startswith('clipboard'):
        return 'CLIPBOARD'
    if stage in ('runtime','first-window','startup'):
        return 'STARTUP'
    if stage in ('verify-settings','legacy','restore-settings','close-window'):
        return 'WINDOW_STATE'
    if stage.startswith(('view-','capture-')) or stage=='complete':
        return 'CAPTURE_OR_VALIDATION'
    return 'UI_CHECK'


def frame(log):
    # Only a capture from the isolated harness. Re-encode to remove ancillary metadata.
    fallback=None
    for line in log.splitlines():
        if line.startswith('CAPTURE '):
            parts=line.split(' ',2)
            if len(parts)==3 and parts[1] in SCENES:
                fallback=('last-'+parts[1],parts[2])
        elif line.startswith('FAULT_FRAME '):
            fallback=('failure',line[12:])
            break
    if not fallback or len(fallback[1])>11000000:
        return None,None
    try:
        raw=base64.b64decode(fallback[1],validate=True)
        with Image.open(io.BytesIO(raw),formats=['PNG']) as image:
            if image.width*image.height>24000000 or image.width<500 or image.height<300:
                return None,None
            clean=image.convert('RGB')
            clean.thumbnail((1920,1200))
            output=io.BytesIO()
            clean.save(output,format='PNG')
            return fallback[0]+'.png',output.getvalue()
    except (ValueError,OSError,Image.DecompressionBombError,SyntaxError):
        return None,None


def save(out,log,check,revision,version,mode):
    d=parse(log)
    d.update(status=check['status'],revision=revision,version=version,mode=mode)
    d['category']=classify(d,d['status'])
    name,image=frame(log) if d['status']=='FAIL' else (None,None)
    d['image']=name
    payload=json.dumps(d,indent=2,ensure_ascii=False).encode()
    (out/'native-diagnostics.json').write_bytes(payload)
    with zipfile.ZipFile(out/'NativeDiagnostics.zip','w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('native-diagnostics.json',payload)
        if image:
            z.writestr(name,image)
            (out/name).write_bytes(image)
    if d['status']=='FAIL':
        check['detail']+=' · '+d['category']+' / '+d['stage']
        if 'exception' in d:
            check['detail']+=f" · {d['exception']} 0x{d['hresult']} L{d['line']}"
    return d
