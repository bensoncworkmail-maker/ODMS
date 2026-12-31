"""Acceptance decisions. Never replay command lines or copy output from a report."""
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
                         'Phase 2G','Phase 2H','Phase 2I','Phase 2J','RC28.5 evidence','Checkout isolation','Explorer','Desktop','Visual','WPF / WebView2','Policy','Supplement','Settings isolation'}
CLIPBOARD = 'Windows DDL Clipboard'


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
                status=meta['status'],evidenceAudit=meta.get('evidenceAudit'),
                checks={x['name']:x['status'] for x in meta['checks']},
                items=''.join({'PASS':'P','REVIEW':'R','NOT RUN':'N'}[x['status']] for x in meta['rows']),
                native=meta.get('native',{}),views={k:v['drift'] for k,v in meta['visual'].items()},
                sizes=[i for i,v in enumerate(meta['sizes']) if v[-1]],count=len(meta['sizes']))


def protected_clipboard(meta, checks):
    """Classify only a completed native probe that explicitly protected the clipboard."""
    diag=meta.get('nativeDiagnostics',{})
    if (checks.get(CLIPBOARD)=='NOT RUN' and checks.get('WPF / WebView2')=='PASS'
        and diag.get('status')=='PASS' and diag.get('stage')=='complete'
        and all(diag.get(k)==meta[k] for k in ('mode','revision','version'))
        and diag.get('clipboard') in ('OCCUPIED','CHANGED')):
        return diag['clipboard']
    return None


def functional_differences(here,reference):
    # Do not count a protected clipboard or a native renderer change as an altered requirement.
    differences=[k for k,v in here['checks'].items() if k!=CLIPBOARD and reference['checks'].get(k)!=v]
    if reference['checks'].keys()-here['checks'].keys()-{CLIPBOARD}:
        differences.append('CI 額外檢查')
    differences.extend(f'D{i:02}' for i,(a,b) in enumerate(zip(here['items'],reference['items']),1) if a!=b)
    if len(here['items'])!=200:
        differences.append('inventory')
    differences.extend(k for k in ('views','sizes','count') if reference.get(k)!=here[k])
    return differences


def compare(meta, reference):
    if not reference:
        return 'MISSING', []
    here=projection(meta)
    if (not isinstance(reference,dict) or reference.get('mode')!='ci' or reference.get('dirty') is not False
            or any(reference.get(k)!=here[k] for k in ['revision','version']) or here['dirty']):
        return 'MISMATCH', []
    if not isinstance(reference.get('checks'),dict) or not isinstance(reference.get('items'),str):
        return 'INVALID', []
    if len(reference['items'])!=200:
        return 'INVALID', []
    diff=functional_differences(here,reference)
    if reference['checks'].get(CLIPBOARD)!=here['checks'].get(CLIPBOARD):
        diff.append(CLIPBOARD)
    if reference.get('status')!=here['status']:
        diff.append('status')
    # Evaluate each scene independently. A resized home must never hide a changed
    # mapping screen or a narrow/reopen consistency failure.
    other=reference.get('native',{})
    environment=False
    if here['native'].keys()!=other.keys():
        diff.append('native')
    for k,v in here['native'].items():
        if k not in other or v==other[k]:
            continue
        prev=other[k]
        if v.get('size')!=prev.get('size') or v.get('environment')!=prev.get('environment'):
            environment=True
            if (v.get('repeat')==prev.get('repeat') and
                'REVIEW' not in (v.get('decision'),prev.get('decision'))):
                continue
        diff.append('native / '+k)
    protected=(diff==[CLIPBOARD] and reference['checks'].get(CLIPBOARD)=='PASS'
               and protected_clipboard(meta,here['checks']))
    if diff and not protected:
        return 'DIFF', diff+(['native environment'] if environment else [])
    if environment:
        from windows_session import approved_runtime
        diff.append('native environment')
        if not (approved_runtime(here['native']) and approved_runtime(other)):
            return 'ENV DIFF',diff
        return ('PROTECTED SKIP' if protected else 'APPROVED VARIANT'),diff
    return ('PROTECTED SKIP',diff) if protected else ('MATCH',[])


def decide(meta, path, auto=False):
    from ci_reference import load_reference, valid_inventory, valid_frame, VIEWS
    from review_evidence import env_diff, baseline_review, audit_ok, ENV_FIELDS
    source="ACTIONS"
    native_changes={}
    check_changes=[]
    state,delta='CI ONLY',[]
    environments={}
    ref=None
    if meta['mode']=='local':
        try:
            ref,source=load_reference(meta,path,auto)
            state,delta=compare(meta,ref)
            if state in ('DIFF','ENV DIFF','PROTECTED SKIP','MATCH','APPROVED VARIANT'):
                native_changes={k:fields for k,v in meta.get('native',{}).items()
                    if (fields:=env_diff(v,ref['native'][k]))}
                for k,fields in native_changes.items():
                    def display(frame):
                        return dict(zip(['size',*ENV_FIELDS],[frame.get('size'),*(frame.get('environment') or [])]))
                    actual=display(meta['native'][k])
                    expected=display(ref['native'][k])
                    environments[k]=[[f,actual.get(f),expected.get(f)] for f in fields]
                check_changes=[[c['name'],c['status'],ref['checks'].get(c['name'],'MISSING')]
                    for c in meta['checks'] if c['status']!=ref['checks'].get(c['name'])]
        except (OSError,ValueError,TypeError,KeyError,AttributeError,RecursionError,OverflowError,
                zipfile.BadZipFile,zlib.error,RuntimeError,EOFError):
            state,source='INVALID','REJECTED'
    checks={x['name']:x['status'] for x in meta['checks']}
    missing=sorted(k for k in REQUIRED if checks.get(k)!='PASS')
    rows=meta.get('rows',[])
    direct=sum(x['status']=='PASS' for x in rows)
    sizes=meta.get('sizes',[])
    inventory=valid_inventory(rows,sizes)
    bad_checks=(len(checks)!=len(meta['checks']) or meta['status'] not in ('PASS','REVIEW')
                or meta['dirty'] or bool(missing) or CLIPBOARD not in checks
                or any(s not in ('PASS','NOT RUN') for s in checks.values()))
    blocked=(bad_checks or state in ('INVALID','MISMATCH') or not inventory
             or any(x[-1] for x in sizes) or any(r['status']=='NOT RUN' for r in rows))
    # A local match can qualify the branch for review only, never for release.
    native=meta.get('native',{})
    from native import SCENES
    visual=meta.get('visual',{})
    baselines=baseline_review(meta)
    frames_ok=(set(native)==set(SCENES) and all(valid_frame(v) for v in native.values()))
    web_ok=(set(visual)==VIEWS and all(type(v.get('drift')) in (int,float)
            and 0<=v['drift']<=100 for v in visual.values()))
    blocked=(blocked or not baselines['intact'] or not frames_ok or not web_ok
             or not audit_ok(meta.get('evidenceAudit')))
    clean_visual=(not meta.get('nativeAlerts') and not baselines['webReview']
                  and not baselines['nativeReview'] and frames_ok
                  and not env_diff(native['narrow'],native['reopen']))
    from windows_session import approved_runtime
    paired=state in ('MATCH','APPROVED VARIANT','PROTECTED SKIP','DIFF','ENV DIFF')
    functional=state if not paired else ('DIFF' if functional_differences(projection(meta),ref) else 'MATCH')
    if not inventory or missing or direct!=200 or any(x[-1] for x in sizes) or baselines['webReview']:
        functional='INCOMPLETE' if functional!='DIFF' else 'DIFF'
    local_runtime=approved_runtime(native) if baselines['intact'] and audit_ok(meta.get('evidenceAudit')) else None
    ci_runtime=approved_runtime(ref['native']) if paired and baselines['intact'] else None
    environment='APPROVED' if local_runtime else 'UNAPPROVED'
    if paired:
        if not local_runtime or not ci_runtime:
            environment='UNAPPROVED'
        elif local_runtime!=ci_runtime:
            environment='APPROVED VARIANT'
    clip=checks.get(CLIPBOARD,'NOT RUN')
    if clip=='PASS' and not audit_ok(meta.get('evidenceAudit')):
        clip='UNVERIFIED'
    ci_clip=ref['checks'][CLIPBOARD] if paired else 'UNPAIRED'
    eligible=(meta['mode']=='local' and state in ('MATCH','APPROVED VARIANT')
              and not blocked and clean_visual and functional=='MATCH'
              and local_runtime and ci_runtime and clip==ci_clip=='PASS' and direct==200)
    ready='BLOCKED' if blocked else ('READY FOR REVIEW' if eligible else 'REVIEW')
    pending=[k for k in ('Oracle 19c','Windows DPI','Stable') if checks.get(k)!='PASS']
    stable='BLOCKED' if pending or blocked or direct!=200 or not eligible else 'REVIEW'
    return dict(readiness=ready,stable=stable,releasePending=pending,baselineReview=baselines,
                functionalParity=functional,environmentStatus=environment,
                approvedWebView2=local_runtime,ciApprovedWebView2=ci_runtime,
                clipboardAcceptance=clip,ciClipboardAcceptance=ci_clip,
                requiredPassed=len(REQUIRED)-len(missing),requiredTotal=len(REQUIRED),
                clipboardGuard=protected_clipboard(meta,checks),inventoryValid=inventory,
                ciSource=source,environmentDetails=environments,nativeChanges=native_changes,checkChanges=check_changes,
                comparison=state,differences=delta,incomplete=missing)
