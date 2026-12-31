"""Only accept bounded WebView2 frames from the synthetic desktop process."""
import base64
import io
import json
import math
from hashlib import sha256
from pathlib import Path

from PIL import Image
from visual import signature

LABELS={'home':'首頁','mapping':'程序與參數映射','narrow':'窄視窗','reopen':'重開後',
        'templates':'範本庫','explorer':'Database Explorer · 未連線入口','generator':'SQL Generator','paste':'貼上資料映射'}
SCENES=tuple(LABELS)


def distance(grid, baseline):
    if len(grid)!=2560 or len(baseline)!=2560:
        raise ValueError('Invalid native grid')
    return round(sum(abs(a-b)>22 for a,b in zip(grid,baseline))*100/2560,2)


def measurement(reference, scene, size, environment, grid):
    profiles=reference['profiles']
    key=json.dumps([scene,*size,environment],separators=(',',':'))
    if key not in profiles:
        known=any(json.loads(k)[0]==scene for k in profiles)
        return ('ENV DIFF' if known else 'MISSING'),None
    if not environment:
        raise ValueError('Missing native environment')
    drift=distance(grid,base64.b64decode(profiles[key]['grid'],validate=True))
    return ('REVIEW' if drift>3 else 'MATCH'),drift


def collect(log, out, digests=None):
    reference=json.loads(Path(__file__).with_name('native-reference.json').read_text())
    runtime=next((line.split()[1] for line in log.splitlines() if line.startswith('Runtime ')), 'unknown')
    context={}
    for line in log.splitlines():
        if line.startswith('VIEW '):
            _,key,dpi,zoom,raw=line.split(' ',4)
            dims=json.loads(raw)
            if (key not in SCENES or key in context or not isinstance(dims,list) or len(dims)!=5
                    or not all(type(x) in (float,int) and math.isfinite(x) and x>=0 for x in dims)
                    or not all(math.isfinite(v) and v>0 for v in (float(dpi),float(zoom)))
                    or min(dims[0],dims[1],dims[4])<=0 or dims[2]>dims[0]):
                raise ValueError('Invalid viewport evidence')
            context[key]=[runtime,float(dpi),float(zoom),*dims]
    frames={}
    grids={}
    for line in log.splitlines():
        if not line.startswith('CAPTURE '):
            continue
        _,scene,data=line.split(' ',2)
        if scene not in SCENES or scene in frames or len(data)>11000000:
            raise ValueError('Unexpected native frame')
        raw=base64.b64decode(data,validate=True)
        if digests is not None:
            digests[scene]=sha256(raw).hexdigest()
        with Image.open(io.BytesIO(raw),formats=['PNG']) as image:
            if image.width<500 or image.height<300 or image.width*image.height>24000000:
                raise ValueError('Invalid capture bounds')
            grid=signature(image.convert('RGB'))
            if max(grid)-min(grid)<60:
                raise ValueError('Blank native capture')
            grids[scene]=grid
            environment=context.get(scene)
            state,drift=measurement(reference,scene,image.size,environment,grid)
            frames[scene]=dict(size=list(image.size),environment=environment,decision=state,drift=drift)
    if set(frames)!=set(SCENES):
        raise ValueError('Missing native evidence')
    if any(frames['reopen'][k]!=frames['narrow'][k] for k in ('size','environment')):
        frames['reopen']['decision']='ENV DIFF'
    else:
        frames['reopen']['repeat']=distance(grids['narrow'],grids['reopen'])
        if frames['reopen']['repeat']>3:
            frames['reopen']['decision']='REVIEW'
    for line in log.splitlines():
        if line.startswith('CAPTURE '):
            _,scene,data=line.split(' ',2)
            (out/(scene+'.png')).write_bytes(base64.b64decode(data,validate=True))
    return frames


def inspect_frames(frames):
    return [name for name,v in frames.items() if v.get('decision')!='MATCH'
            or v.get('drift') is None or v['drift']>3 or v.get('repeat',0)>3]
