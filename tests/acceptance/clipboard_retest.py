"""B reuses one audited local full run. No report supplies a path, executable or command."""
import ctypes
import datetime
import hashlib
from html import escape
import io
import json
import os
from pathlib import Path
import re
import secrets
import stat
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

from bootstrap import safe
from ci_reference import loads, load_reference, valid_inventory
from native import collect, inspect_frames, SCENES
from native_diagnostics import save
from recovery import CLIPBOARD, REQUIRED, compare, decide
from review_evidence import audit_ok, baseline_review, verify_measurements, env_diff
from windows_session import ClipboardTrace, approved_runtime

ROOT=Path(__file__).resolve().parents[2]
BIN=Path('tests/NativeAcceptance/bin/Debug/net10.0-windows')
FILES=('acceptance.json','summary.json','native-diagnostics.json','NativeDiagnostics.zip',
       *(name+'.png' for name in SCENES))
STAMP='%Y%m%dT%H%M%S%fZ'
RELEASE=('Oracle 19c','Windows DPI','Stable')


class Rejected(ValueError):
    pass


def require(ok,reason):
    if not ok:
        raise Rejected(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value,sort_keys=True,allow_nan=False,separators=(',',':')).encode()


def protected(raw,open_existing=False):
    """Windows DPAPI current user. Only a digest is sealed, never clipboard data."""
    class Blob(ctypes.Structure):
        _fields_=[('size',ctypes.c_uint32),('data',ctypes.c_void_p)]
    buf=ctypes.create_string_buffer(raw)
    source=Blob(len(raw),ctypes.addressof(buf))
    dest=Blob()
    api=ctypes.WinDLL('crypt32',use_last_error=True)
    fn=api.CryptUnprotectData if open_existing else api.CryptProtectData
    fn.argtypes=[ctypes.POINTER(Blob),ctypes.c_void_p,ctypes.c_void_p,ctypes.c_void_p,
                 ctypes.c_void_p,ctypes.c_uint32,ctypes.POINTER(Blob)]
    # UI forbidden, no machine-wide sharing.
    require(fn(ctypes.byref(source),None,None,None,None,1,ctypes.byref(dest)),'USER_SEAL')
    try:
        return ctypes.string_at(dest.data,dest.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(dest.data))


def bounded(path,limit):
    info=path.lstat()
    require(stat.S_ISREG(info.st_mode) and not getattr(info,'st_file_attributes',0)&stat.FILE_ATTRIBUTE_REPARSE_POINT
            and 0<info.st_size<=limit,'UNSAFE_FILE')
    with path.open('rb') as f:
        raw=f.read(limit+1)
    require(len(raw)==info.st_size,'FILE_CHANGED')
    return raw


def binaries(root):
    # Bind the entire existing harness, including dependencies and generated WebUI.
    here=root
    for part in BIN.parts:
        here/=part
        safe(here)
    files={}
    def scan(folder):
        for item in folder.iterdir():
            if item.is_dir():
                safe(item)
                scan(item)
            else:
                files[item.relative_to(here).as_posix()]=digest(bounded(item,128*1024*1024))
    scan(here)
    require({'NativeAcceptance.dll','ODMS.Desktop.dll','NativeAcceptance.runtimeconfig.json',
             'WebUI/index.html'}<=files.keys(),'BUILD_MISSING')
    return digest(encode(files))


def latest(root):
    folder=root/'artifacts'/'acceptance'
    safe(root/'artifacts')
    safe(folder)
    out=max((d for d in folder.iterdir() if re.fullmatch(r'[0-9]{8}T[0-9]{12}Z',d.name)),default=None)
    require(out is not None,'FULL_RUN_REQUIRED')
    safe(out)
    return out


def checkout(root):
    def git(*args):
        return subprocess.check_output(['git',*args],cwd=root,text=True,timeout=25).strip()
    require(not git('status','--porcelain','--untracked-files=normal'),'DIRTY_CHECKOUT')
    version=ET.parse(root/'Version.props').findtext('.//Version')
    return git('rev-parse','HEAD'),git('rev-parse','HEAD^{tree}'),version


def full_evidence(folder):
    return {k:bounded(folder/k,8_000_000 if k.endswith('.png') else 1_000_000) for k in FILES}


def validate_full(doc,folder,files,revision,version):
    require(doc['mode']=='local' and doc['dirty'] is False and doc['revision']==revision
            and doc['version']==version and doc['system']=='win32' and doc['status']=='REVIEW','FULL_IDENTITY')
    require(datetime.datetime.strptime(folder.name,STAMP).replace(tzinfo=datetime.timezone.utc)
            .isoformat(timespec='seconds')==doc['utc'],'RUN_TIMESTAMP')
    summary=loads(files['summary.json'])
    require({'revision','version','mode','clipboardTrace','evidenceAudit','readiness','comparison','clipboardStatus'}
            <=summary.keys() and all(doc[k]==v for k,v in summary.items()),'SUMMARY_MISMATCH')
    require(loads(files['acceptance.json'])==doc and doc['nativeDiagnostics']==loads(files['native-diagnostics.json']),
            'FULL_RECORD_MISMATCH')
    with zipfile.ZipFile(io.BytesIO(files['NativeDiagnostics.zip'])) as z:
        require(z.namelist()==['native-diagnostics.json'] and z.infolist()[0].file_size<1_000_000
                and z.read('native-diagnostics.json')==files['native-diagnostics.json'],'DIAGNOSTICS_MISMATCH')
    checks={c['name']:c['status'] for c in doc['checks']}
    expected={**dict.fromkeys(REQUIRED,'PASS'),**dict.fromkeys(RELEASE,'NOT RUN'),CLIPBOARD:'NOT RUN'}
    require(len(checks)==len(doc['checks']) and checks==expected and valid_inventory(doc['rows'],doc['sizes'])
            and all(r['status']=='PASS' for r in doc['rows']) and not any(s[-1] for s in doc['sizes']),
            'INCOMPLETE_FULL')
    require(doc['clipboardTrace']['selection'] in ('F','E') and doc['clipboardTrace']['renderer'] in ('S','V')
            and doc['clipboardTrace']['events'][-1][0]=='before-native','PREFLIGHT_MISSING')
    proof=verify_measurements(doc,folder)
    require(proof==doc['evidenceAudit'] and audit_ok(proof) and not doc['nativeAlerts']
            and not inspect_frames(doc['native']),'FULL_MEASUREMENTS')
    ref,source=load_reference(doc,None)
    require(source=='CMD / ENV' and ref['checks']==dict(expected,**{CLIPBOARD:'PASS'}),'PINNED_PUSH_REQUIRED')
    gate=decide(doc,None)
    require(all(doc[k]==v for k,v in gate.items()) and gate['readiness']=='REVIEW'
            and gate['stable']=='BLOCKED' and gate['comparison']=='PROTECTED SKIP'
            and gate['functionalParity']=='MATCH' and gate['environmentStatus'] in ('APPROVED','APPROVED VARIANT')
            and gate['clipboardGuard']==doc['clipboardStatus']==doc['nativeDiagnostics']['clipboard']
            and gate['clipboardGuard'] in ('OCCUPIED','CHANGED') and gate['ciClipboardAcceptance']=='PASS'
            and gate['checkChanges']==[[CLIPBOARD,'NOT RUN','PASS']],'NOT_SOLE_PROTECTED_SKIP')
    return ref


def binding(root,folder,doc,files):
    revision,tree,version=checkout(root)
    require(latest(root)==folder,'NEWER_FULL_OR_RETRY')
    require('ODMS_CI_REFERENCE' in os.environ,'USE_PINNED_CMD')
    ref=validate_full(doc,folder,files,revision,version)
    require(doc['nativeBuild']==binaries(root),'BUILD_CHANGED')
    return dict(schema=1,run=folder.name,tree=tree,revision=revision,version=version,
                checkout=digest(os.fsencode(str(root.resolve()).casefold())),build=doc['nativeBuild'],
                push=digest(encode(ref)),files={k:digest(v) for k,v in files.items()})


def issue(out,doc,root):
    # Keep the user-bound receipt out of both the portable report and source control.
    try:
        link=binding(root,out,loads(encode(doc)),full_evidence(out))
        seal=protected(hashlib.sha256(encode(link)).digest())
        with tempfile.NamedTemporaryFile(dir=root/'artifacts',delete=False) as f:
            f.write(seal)
        os.replace(f.name,root/'artifacts'/'clipboard-base.dpapi')
        print('F protected skip verified. Choose B in this CMD to retest without rebuilding.',flush=True)
    except Exception as exc:
        print('Standalone B unavailable:',str(exc) if isinstance(exc,Rejected) else type(exc).__name__,
              'Keep this report. Use the pinned CMD for F.',flush=True)


def source(root):
    folder=latest(root)
    require(all((folder/k).is_file() for k in FILES),'LATEST_RUN_INCOMPLETE')
    files=full_evidence(folder)
    doc=loads(files['acceptance.json'])
    link=binding(root,folder,doc,files)
    sealed=bounded(root/'artifacts'/'clipboard-base.dpapi',16384)
    require(protected(sealed,True)==hashlib.sha256(encode(link)).digest(),'RECEIPT_MISMATCH')
    return doc,link,files


def check_transcript(log,nonce):
    lines=log.splitlines()
    markers=[line for line in lines if line.startswith('PROBE_')]
    require(markers==['PROBE_START '+nonce,'PROBE_END '+nonce],'PROBE_IDENTITY')
    begin,end=(lines.index(m) for m in markers)
    inside=lines[begin+1:end]
    require(inside and sum(line.startswith('WPF Clipboard ') and 'policy' not in line for line in inside)==1
            and sum(line.startswith('STEP clipboard-guard ') for line in inside)==1
            and inside[0].startswith('STEP clipboard-policy ')
            and sum(line.startswith('STEP clipboard-policy ') for line in inside)==1
            and len([s for s in lines if s.startswith('STEP complete ')])==1
            and lines[-1].startswith('STEP complete '),'PROBE_ORDER')


def adjudicate(base,record,folder):
    # A supplement is a distinct record. Never patch the original checks or screenshots.
    d=record['nativeDiagnostics']
    require(record['mode']=='clipboard' and d['mode']=='clipboard'
            and record['revision']==base['revision'] and record['version']==base['version'],'PROBE_BUILD')
    frames=record['native']
    require(approved_runtime(frames)==base['approvedWebView2'] and not inspect_frames(frames)
            and all(not env_diff(frames[k],base['native'][k]) for k in SCENES),'PROBE_ENVIRONMENT')
    ref,_=load_reference(base,None)
    require(compare(dict(base,native=frames),ref)[0]=='PROTECTED SKIP','PROBE_CI_DIFF')
    require(record['clipboardTrace']['selection']=='B'
            and record['clipboardTrace']['events'][-1][:2]==['before-native','EMPTY']
            and record['clipboardTrace']['renderer']==base['clipboardTrace']['renderer'],'PROBE_PREFLIGHT')
    steps=[s for s,_ in d['steps']]
    focus=['clipboard-policy','foreground','handoff','restore-focus','clipboard-guard']
    start=steps.index('clipboard-policy')
    require(steps[start:start+len(focus)]==focus and steps.count('complete')==1
            and steps.count('restore-focus')==1 and steps[-1]=='complete','PROBE_FOCUS')
    require(len(record['checks'])==2 and [c['name'] for c in record['checks']]==['WPF / WebView2',CLIPBOARD],
            'PROBE_CHECKS')
    proof=verify_measurements(dict(record,visual=base['visual']),folder)
    require(audit_ok(proof) and baseline_review(base)['intact'],'PROBE_MEASUREMENTS')
    require(record['settingsUnchanged'] is True and record['checkoutUnchanged'] is True,'PROBE_ISOLATION')
    require(d['clipboard'] in ('PASS','OCCUPIED','CHANGED'),'PROBE_RESULT')
    ok=d['clipboard']=='PASS'
    return dict(readiness='READY FOR REVIEW' if ok else 'REVIEW',stable='BLOCKED',
                evidenceAudit=proof,clipboardAcceptance='PASS' if ok else 'NOT RUN',
                clipboardGuard=None if ok else d['clipboard'],functionalParity=base['functionalParity'],
                environmentStatus=base['environmentStatus'],releasePending=base['releasePending'])


def publish(out,record,files):
    summary=encode(record)
    (out/'retest.json').write_bytes(summary)
    message='五筆合成 DDL 已成功讀回，可提交人工審閱。' if record['clipboardAcceptance']=='PASS' else '剪貼簿受保護，本輪未讀回。請在空白工作階段再選 B。'
    rows=[('完整驗收',record['base']['run']),('補驗',record['run']),('提交',record['revision']),
          ('功能一致性',record['functionalParity']),('核准環境',record['environmentStatus']),
          ('原始讀回','NOT RUN · '+record['originalGuard']),('本輪讀回',record['clipboardAcceptance']),
          ('PR',record['readiness']),('Stable',record['stable'])]
    html=('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>ODMS · 剪貼簿補驗</title>'
          '<style>body{max-width:840px;margin:5vh auto;padding:20px;font:16px/1.7 system-ui;color:#163446}'
          'th,td{padding:8px 14px;border-bottom:1px solid #ddd;text-align:left}h1{color:#08766e}</style>'
          '<h1>ODMS '+escape(record['version'])+' · 剪貼簿補驗</h1><p>'+message+'</p><table>'+
          ''.join('<tr><th>'+name+'</th><td>'+escape(value)+'</td></tr>' for name,value in rows)+
          '</table><p>本機完整驗收原檔已保留。八個原生場景重新核對，門檻 3%。本輪未重跑其餘功能套件。'
          '人工走查、Oracle、實體 DPI 與發佈驗收另行核對。不授權合併或發佈。</p></html>')
    report=out/'ODMS_Clipboard.html'
    report.write_text(html,encoding='utf-8')
    with zipfile.ZipFile(out/'ClipboardEvidence.zip','x',zipfile.ZIP_DEFLATED) as z:
        for k,v in files.items():
            z.writestr('full/'+k,v)
        for k in ('retest.json','ODMS_Clipboard.html',*FILES[2:]):
            z.writestr('retest/'+k,bounded(out/k,8_000_000))
    print('B:',record['clipboardAcceptance'],'PR:',record['readiness'],'Stable: BLOCKED')
    print('Evidence:',out/'ClipboardEvidence.zip')
    os.startfile(report)


def main(root=ROOT):
    require(os.name=='nt' and not os.getenv('GITHUB_ACTIONS') and __debug__
            and not os.getenv('PYTHONOPTIMIZE') and not os.getenv('ODMS_TEST_INLINE'),'LOCAL_WINDOWS_ONLY')
    os.chdir(root)
    from phase2f import snapshot
    from run import execute
    print('B / Verifying the latest full run, checkout, build and Windows push reference.',flush=True)
    subprocess.run([sys.executable,'-I','tools/source-integrity.py','--check'],check=True,timeout=60)
    doc,link,files=source(root)
    print('F:',link['run'],doc['clipboardGuard'],'WebView2',doc['approvedWebView2'],flush=True)
    before=snapshot()
    require(before is not None,'SETTINGS_UNAVAILABLE')
    active=doc['clipboardTrace']['renderer']
    require(not any(k.upper().startswith('WEBVIEW2_') for k in os.environ),'RUNTIME_OVERRIDE')
    os.environ['ODMS_ACCEPTANCE_FIXED']='1' if active=='V' else ''
    trace=ClipboardTrace('B')
    trace.prepare(True)
    # The user may have waited at R/Q. Recheck all bindings before launching.
    require(source(root)[1]==link,'CHANGED_DURING_WAIT')
    trace.record('before-native')
    require(trace.data['events'][-1][1]=='EMPTY','CLIPBOARD_CHANGED')
    stamp=datetime.datetime.now(datetime.timezone.utc).strftime(STAMP)
    parent=root/'artifacts'/'clipboard'
    safe(parent)
    out=parent/stamp
    out.mkdir(parents=True,exist_ok=False)
    nonce=secrets.token_hex(16)
    build=(link['revision'],link['version'])
    print('B / Standalone Windows DDL readback and eight native scenes. Keep the desktop active.',flush=True)
    check,log=execute('WPF / WebView2',['dotnet',str(BIN/'NativeAcceptance.dll')],timeout=110,
                      build=build,probe=(nonce,doc['approvedWebView2']))
    diag=save(out,log,check,*build,'clipboard')
    require(check['status']=='PASS','NATIVE_FAILED')
    check_transcript(log.strip(),nonce)
    hashes={}
    frames=collect(log,out,hashes)
    clip='PASS' if diag['clipboard']=='PASS' else 'NOT RUN'
    record=dict(mode='clipboard',version=build[1],revision=build[0],run=stamp,base=link,
                challenge=nonce,originalGuard=doc['clipboardGuard'],native=frames,nativePng=hashes,
                nativeDiagnostics=diag,clipboardTrace=dict(trace.data,renderer=active),
                checks=[check,dict(name=CLIPBOARD,status=clip)],settingsUnchanged=before==snapshot(),
                checkoutUnchanged=source(root)[1]==link)
    record.update(adjudicate(doc,record,out))
    publish(out,record,files)


if __name__=='__main__':
    try:
        main()
    except Exception as exc:
        print('B stopped:',str(exc) if isinstance(exc,Rejected) else type(exc).__name__,
              'No review credit. Check clipboard and the latest full run. Use F for missing or changed evidence.')
        sys.exit(1)
