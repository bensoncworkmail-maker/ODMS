"""Only accept bounded WebView2 frames from the synthetic desktop process."""
import base64
import io
import json
from pathlib import Path

from PIL import Image
from visual import signature

SCENES=('home','mapping','narrow','reopen')


def distance(grid, baseline):
    if len(grid)!=2560 or len(baseline)!=2560:
        raise ValueError('Invalid native grid')
    return round(sum(abs(a-b)>22 for a,b in zip(grid,baseline))*100/2560,2)


def collect(log, out):
    reference=json.loads(Path(__file__).with_name('native-reference.json').read_text())['views']
    frames={}
    grids={}
    for line in log.splitlines():
        if not line.startswith('CAPTURE '):
            continue
        _,scene,data=line.split(' ',2)
        if scene not in SCENES or scene in frames or len(data)>11000000:
            raise ValueError('Unexpected native frame')
        raw=base64.b64decode(data,validate=True)
        with Image.open(io.BytesIO(raw),formats=['PNG']) as image:
            if image.width<500 or image.height<300 or image.width*image.height>24000000:
                raise ValueError('Invalid capture bounds')
            grid=signature(image.convert('RGB'))
            if max(grid)-min(grid)<60:
                raise ValueError('Blank native capture')
            grids[scene]=grid
            base=reference[scene]
            frames[scene]=dict(size=list(image.size),referenceSize=base['size'],
                drift=distance(grid,base64.b64decode(base['grid'],validate=True)))
    if set(frames)!=set(SCENES):
        raise ValueError('Missing native evidence')
    frames['reopen']['repeat']=distance(grids['narrow'],grids['reopen'])
    for line in log.splitlines():
        if line.startswith('CAPTURE '):
            _,scene,data=line.split(' ',2)
            (out/(scene+'.png')).write_bytes(base64.b64decode(data,validate=True))
    return frames


def inspect_frames(frames):
    return [name for name,v in frames.items() if v['drift']>3 or v.get('repeat',0)>3
            or v['size']!=v['referenceSize']]
