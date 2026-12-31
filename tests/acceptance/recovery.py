"""RC17 acceptance decisions. Never replay command lines or copy output from a report."""
import base64
import json
import os
import sys
import zipfile
import zlib

PROJECTS = 'DesktopPolicyChecks GovernanceChecks EnterpriseChecks'.split()
PYTHON = ('profile_validation pilot_policy commit_policy phase6a_policy offline excel '
          'connected_ui diagnostics_ui pilot_ui commit_ui enterprise_ui journal_viewer sign_approval').split()
ENGINES = {'Connector PS5.1': 'powershell.exe', 'Connector PS7': 'pwsh.exe'}
POLICY = {k: ['dotnet','run','--project','tests/'+k,'--no-build','--no-restore'] for k in PROJECTS}
POLICY.update({k:[sys.executable,'tests/test_'+k+'.py'] for k in PYTHON})
POLICY['Portable PS7'] = ['pwsh.exe','-NoProfile','-NonInteractive','-File','tools/Test-Portable.ps1']
POLICY['Portable PS5.1'] = ['powershell.exe','-NoProfile','-NonInteractive','-File','tools/Test-Portable.ps1']
for key, engine in ENGINES.items():
    POLICY[key] = [engine,'-NoProfile','-NonInteractive','-File','Connector/Test-Connector.ps1','-ExpectedMajor','5' if key.endswith('5.1') else '7']
REQUIRED = set(POLICY) | {'Preflight','Integrity','Baseline','Assets','Build','Audit','Gate tests',
                         'Phase 2G','Phase 2H','Phase 2I','Phase 2J','RC28.1 evidence','Checkout isolation','Explorer','Desktop','Visual','WPF / WebView2','Policy','Supplement','Settings isolation'}


def diagnostic(log, code):
    # Log only fixed signals, never stderr, arguments, user paths or matched values.
    signals = ['Mouse wheel did not scroll','EvalError','Previous layout migration','Unexpected WPF bounds','Saved width','Host policy','Windows clipboard round trip failed','PROFILE_ID','PROFILE_COUNT','PROFILE_ROUTINES','TimeoutExpired','FileNotFoundError',
               'PermissionError','CommandNotFoundException','Get-FileHash','FileNotFoundException',
               'ParameterBindingException','PSSecurityException','UnauthorizedAccessException',
               'Invalid manifest line','Required manifest entries missing','Manifest missing',
               'Expected rejection','Hash mismatch','Unexpected file','AssertionError','TimeoutError','PILOT_DISABLED',
               'Diagnostic did not stop before DNS','Execution gate not enforced',
               'authorized profiles (200)','Incorrect engine','ModuleNotFoundError']
    found = [s for s in signals if s in log]
    return 'exit='+str(code)+' · '+(' / '.join(found) or 'CHECK_FAILED')


def failed(previous, revision, dirty):
    if (dirty or previous.get('dirty') is not False or previous.get('revision')!=revision
            or previous.get('mode')!='local' or previous.get('status')!='FAIL'):
        raise ValueError('A clean, same-build failed full local run is required')
    names={c['name'] for c in previous['checks'] if c['status']=='FAIL'}
    if not names or not names<=REQUIRED or names & {'Integrity','Assets','Baseline','Build','Settings isolation','Checkout isolation'}:
        raise ValueError('Run full acceptance to restore prerequisites')
    return names-{'Policy'} or set(POLICY)|{'Desktop'}


def projection(meta):
    return dict(revision=meta['revision'],version=meta['version'],dirty=meta['dirty'],mode=meta['mode'],
                status=meta['status'], checks={x['name']:x['status'] for x in meta['checks']},
                items=''.join({'PASS':'P','REVIEW':'R','NOT RUN':'N'}[x['status']] for x in meta['rows']),
                native=meta.get('native',{}),views={k:v['drift'] for k,v in meta['visual'].items()},
                sizes=[i for i,v in enumerate(meta['sizes']) if v[-1]],count=len(meta['sizes']))


def compare(meta, reference):
    if not reference:
        return 'MISSING', []
    here=projection(meta)
    if (not isinstance(reference,dict) or reference.get('mode')!='ci' or reference.get('dirty') is not False
            or any(reference.get(k)!=here[k] for k in ['revision','version']) or here['dirty']):
        return 'MISMATCH', []
    if not isinstance(reference.get('checks'),dict) or not isinstance(reference.get('items'),str):
        return 'INVALID', []
    diff=[k for k,v in here['checks'].items() if reference['checks'].get(k)!=v]
    if reference['checks'].keys()-here['checks'].keys():
        diff.append('CI 額外檢查')
    if len(reference['items'])!=200:
        return 'INVALID', []
    diff.extend(f'D{i:02}' for i,(a,b) in enumerate(zip(here['items'],reference['items']),1) if a!=b)
    for key in ('native','views','sizes','count','status'):
        if reference.get(key)!=here[key]:
            diff.append(key)
    if 'native' in diff and isinstance(reference.get('native'),dict):
        if any((v.get('size'),v.get('environment')) !=
               (reference['native'][k].get('size'),reference['native'][k].get('environment'))
               for k,v in here['native'].items() if k in reference['native']):
            diff[diff.index('native')]='native environment'
            if diff==['native environment']:
                return 'ENV DIFF',diff
    return ('DIFF' if diff else 'MATCH'),diff


def decide(meta, path, auto=False):
    from ci_reference import load_reference, VIEWS
    from review_evidence import env_diff
    source="ACTIONS"
    native_changes={}
    check_changes=[]
    state,delta='CI ONLY',[]
    if meta['mode']=='local':
        try:
            ref,source=load_reference(meta,path,auto)
            state,delta=compare(meta,ref)
            if state in ('DIFF','ENV DIFF','MATCH'):
                native_changes={k:fields for k,v in meta.get('native',{}).items()
                    if (fields:=env_diff(v,ref['native'][k]))}
                check_changes=[[c['name'],c['status'],ref['checks'].get(c['name'],'MISSING')]
                    for c in meta['checks'] if c['status']!=ref['checks'].get(c['name'])]
        except (OSError,ValueError,TypeError,KeyError,AttributeError,RecursionError,OverflowError,
                zipfile.BadZipFile,zlib.error,RuntimeError,EOFError):
            state,source='INVALID','REJECTED'
    checks={x['name']:x['status'] for x in meta['checks']}
    missing=sorted(k for k in REQUIRED if checks.get(k)!='PASS')
    blocked=(len(checks)!=len(meta['checks']) or meta['status']=='FAIL' or meta['dirty'] or missing or state in ('INVALID','MISMATCH')
             or any(checks.get(k)=='FAIL' for k in checks))
    blocked=blocked or any(x[-1] for x in meta.get('sizes',[]))
    # A local match can qualify the branch for review only, never for release.
    rows=meta.get('rows',[])
    direct=sum(x['status']=='PASS' for x in rows)
    native=meta.get('native',{})
    from native import SCENES
    clean_visual=(not meta.get('nativeAlerts') and set(native)==set(SCENES)
                  and all(v.get('decision')=='MATCH' and v.get('environment')
                          and v.get('drift') is not None and 0<=v['drift']<=3 for v in native.values())
                  and 0<=native['reopen'].get('repeat',100)<=3
                  and set(meta.get('visual',{}))==VIEWS and len(meta.get('sizes',[]))==32
                  and all(x['drift'] is not None and x['drift']<=3 for x in meta['visual'].values())
                  and not any(x[-1] for x in meta['sizes']))
    eligible=(state=='MATCH' and clean_visual and len(rows)==200 and direct==200
              and all(x['status'] in ('PASS','REVIEW') for x in rows))
    ready='BLOCKED' if blocked else ('READY FOR REVIEW' if eligible else 'REVIEW')
    pending=[k for k in ('Oracle 19c','Windows DPI','Stable') if checks.get(k)!='PASS']
    stable='BLOCKED' if pending or blocked or direct!=200 or not eligible else 'REVIEW'
    return dict(readiness=ready,stable=stable,releasePending=pending,
                ciSource=source,nativeChanges=native_changes,checkChanges=check_changes,
                comparison=state,differences=delta,incomplete=missing)
