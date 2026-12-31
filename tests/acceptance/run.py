"""Phase 2J. A fresh report per run, no authority to publish or contact Oracle."""
import argparse
import datetime
import json
import os
from pathlib import Path
import subprocess
import sys
import shutil
import re
from recovery import POLICY, PYTHON, ENGINES, diagnostic, failed, decide
import tempfile
import time
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PY = sys.executable
WINDOWS = os.name=='nt'
SHELL = ['powershell.exe','-NoProfile','-NonInteractive','-File']
SCENARIOS = [
    ('瀏覽 Package Body',[166,167]),('搜尋及定位 Function',[168,169]),
    ('從大綱建立批次',[170,171]),('貼上 53 筆 PERSON_ID',[154,158,175]),
    ('確認單一參數映射',[182,183,184]),('取得 Function 結果',[173,174,175]),
    ('設定業務成功碼',[176,177]),('多個 IN / OUT 參數',[181]),
    ('Overload 與 IN OUT',[170,172,187,199]),('定位並修正映射錯誤',[188,189,190]),
    ('確認交易與環境',[185,186,193]),('切換 SQL 格式',[194,195,196]),
    ('檢閱混合結果',[197]),('篩選及匯出 CSV',[198]),
    ('窄視窗與布局記憶',[144,149,167])]
EXTRA = {f'2E.{i}' for i in range(1,16)} | {'RC19 shell','RC19 notices','RC19 isolation','generator','advanced','layout','collect','results','documents','transfer'}


def catalog():
    rows=json.loads((HERE/'catalog.json').read_text(encoding='utf-8'))
    if [x['id'] for x in rows]!=[f'D{i:02}' for i in range(1,201)]:
        raise ValueError('Missing, duplicate or misordered requirement')
    for row in rows:
        if not row['test'] or not row['title'] or row['scope'] not in ('direct','partial'):
            raise ValueError(row['id'])
    return rows


def classify(rows, evidence):
    for row in rows:
        row['status']=('NOT RUN' if row['test'] not in evidence or (row.get('design') and row['design'] not in evidence) or (row.get('extra') and row['extra'] not in evidence) else
                       'REVIEW' if row['scope']=='partial' else 'PASS')
    return rows


def gate(checks, rows, screens, sizes):
    from ci_reference import valid_inventory, VIEWS
    if (not checks or any(c['status'] not in ('PASS','NOT RUN') for c in checks)
            or not valid_inventory(rows,sizes) or any(x['status']=='NOT RUN' for x in rows)
            or set(screens)!=VIEWS or any(type(x.get('drift')) not in (int,float)
                                         or not 0<=x['drift']<=100 for x in screens.values())):
        return 'FAIL'
    if (any(c['status']!='PASS' for c in checks) or any(r['status']!='PASS' for r in rows)
            or any(x['drift']>3 for x in screens.values()) or any(s[-1] for s in sizes)):
        return 'REVIEW'
    return 'PASS'


def stream_native(args,env,timeout):
    # Drain stdout concurrently with the timeout. Forward only allowlisted events,
    # never arbitrary native output, paths, payloads or base64 screenshots.
    from native_diagnostics import CLIP
    from threading import Thread
    lines=[]
    with subprocess.Popen(args,cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                          encoding='utf-8',errors='replace',env=env) as proc:
        def drain():
            for line in proc.stdout:
                lines.append(line)
                marker=line.rstrip()
                if marker in CLIP:
                    print('Clipboard / native',CLIP[marker],flush=True)
                elif re.fullmatch(r'STEP (clipboard-policy|foreground|handoff|restore-focus|clipboard-guard|clipboard-roundtrip|complete) [0-9]{1,8}',marker):
                    print('Native /',marker.split()[1],flush=True)
        thread=Thread(target=drain,daemon=True)
        thread.start()
        try:
            code=proc.wait(timeout=timeout)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()
            raise subprocess.TimeoutExpired(args,timeout,output=''.join(lines))
        thread.join(timeout=5)
        if thread.is_alive():
            raise OSError('Native diagnostics unavailable')
    return subprocess.CompletedProcess(args,code,''.join(lines),'')


def execute(name, args, timeout=300, optional=False, build=None, probe=None):
    start=time.monotonic()
    print('CHECK',name,flush=True)
    env={**os.environ,'PYTHONUTF8':'1'}
    # Never pass pwsh's module search path to Windows PowerShell or vice versa.
    if args[0] in ENGINES.values():
        env={k:v for k,v in env.items() if k.lower()!='psmodulepath'}
    if build is not None:
        from windows_session import native_environment
        try:
            env=native_environment(env,*build).copy()
            env.pop('ODMS_CLIPBOARD_PROBE',None)
            if probe is not None:
                nonce,runtime=probe
                env.update(ODMS_CLIPBOARD_PROBE=nonce,ODMS_EXPECT_RUNTIME=runtime)
        except (KeyError,TypeError,ValueError,OSError,subprocess.SubprocessError,RecursionError):
            print("Fixed Version verification failed. Use S for system or provision the isolated VM.",flush=True)
            return dict(name=name,status='FAIL',seconds=0,detail='Fixed Version 驗證未通過，已停止原生驗收。'), ''
    try:
        if build is not None:
            result=stream_native(args,env,timeout)
        else:
            result=subprocess.run(args,cwd=ROOT,capture_output=True,encoding='utf-8',
                                  errors='replace',timeout=timeout,env=env)
        code=result.returncode
        log=result.stdout+'\n'+result.stderr
    except subprocess.TimeoutExpired as exc:
        partial=exc.stdout or b''
        log=(partial.decode('utf-8','replace') if isinstance(partial,bytes) else partial)+'\nTimeoutExpired'
        code=1
    except OSError as exc:
        code,log=1,type(exc).__name__
    status='PASS' if code==0 else 'NOT RUN' if optional and code==77 else 'FAIL'
    if status!='PASS':
        print(diagnostic(log,code),flush=True)
    display=args[:-1] if name in ('Visual','Phase 2G','Phase 2H','Phase 2I','Phase 2J') else args
    detail=' '.join('python' if x==PY else str(x) for x in display)
    if status!='PASS':
        detail+=' · '+diagnostic(log,code)
        if name in ('RC28.7 evidence','Phase 2G','Phase 2H','Phase 2I','Phase 2J','Desktop','Explorer','Gate tests'):
            # Emit only line numbers for the known test, never paths, argument values or output.
            source=Path(args[1]).name
            where=re.findall(r'File "[^"\n]*[\\/]'+re.escape(source)+r'", line ([0-9]{1,5}),',log)
            if where:
                detail+=' · '+source+':'+','.join(where[-3:])
                print('Test location',source,where[-3:],flush=True)
        if name=='Visual':
            lines=re.findall(r'^VISUAL_LINE ([0-9]{1,5})$',log,re.M)
            if lines:
                detail+=' · visual.py:'+','.join(lines[-3:])
                print(detail,flush=True)
    return dict(name=name,status=status,seconds=round(time.monotonic()-start,1),detail=detail),log


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--ci',action='store_true')
    parser.add_argument('--retry-failed',action='store_true')
    parser.add_argument('--ci-auto',action='store_true')
    parser.add_argument('--require-empty',action='store_true')
    opts=parser.parse_args()
    if not __debug__ or os.environ.get('PYTHONOPTIMIZE') or os.environ.get('ODMS_TEST_INLINE'):
        raise SystemExit('Use unoptimized Python and a routed desktop harness')
    if opts.ci and os.environ.get('GITHUB_ACTIONS')!='true':
        raise SystemExit('CI mode requires Actions')
    os.chdir(ROOT)
    revision=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
    dirty=bool(subprocess.check_output(['git','status','--porcelain','--untracked-files=no']))
    version=ET.parse('Version.props').findtext('.//Version')
    from windows_session import ClipboardTrace
    trace=None
    if WINDOWS and not opts.retry_failed:
        selection='CI' if opts.ci else 'E' if opts.require_empty else 'F'
        trace=ClipboardTrace(selection)
        if opts.ci:
            trace.record('preflight')
        else:
            trace.prepare(opts.require_empty)
    now=datetime.datetime.now(datetime.timezone.utc)
    out=ROOT/'artifacts'/'acceptance'/now.strftime('%Y%m%dT%H%M%S%fZ')
    out.mkdir(parents=True,exist_ok=False)
    mode='ci' if opts.ci else 'retry' if opts.retry_failed else 'local'
    selected=None
    if opts.retry_failed:
        if opts.ci or not WINDOWS:
            raise SystemExit('Retry requires a Windows local run')
        latest=max(out.parent.glob('*/acceptance.json'),default=None)
        if not latest:
            raise SystemExit('Run full acceptance first')
        selected=failed(json.loads(latest.read_text(encoding='utf-8')),revision,dirty)
    from phase2f import snapshot, actions, history
    before=snapshot()
    checks=[]
    evidence=set()
    def record(name,status,detail):
        checks.append(dict(name=name,status=status,detail=detail,seconds=None))
    def test(name,args,**kwargs):
        if selected and name not in selected and name not in ('Integrity','Assets','Build'):
            return False,''
        check,log=execute(name,args,**kwargs)
        checks.append(check)
        return check['status']=='PASS',log
    from preflight import check
    probes=check()
    missing=[k for k,v in probes.items() if not v]
    record('Preflight','FAIL' if missing else 'PASS','缺少 '+', '.join(missing) if missing else ', '.join(probes))
    if opts.ci:
        for name in ('Integrity','Baseline','Assets','Build','Policy','Audit'):
            result=os.environ.get('GATE_'+name.upper(),'missing')
            record(name,'PASS' if result=='success' else 'FAIL','GitHub Actions · '+result)
    else:
        for name,args in [('Integrity',['tools/source-integrity.py','--check']),
                          ('Baseline',['tests/test_baseline.py']),('Assets',['tools/build-webui.py','--check'])]:
            test(name,[PY,*args])
        if WINDOWS and all(c['status']=='PASS' for c in checks if c['name']!='Preflight'):
            ok,_=test('Build',SHELL+['tools/Build-Desktop.ps1'],timeout=1200)
            if ok:
                test('Audit',SHELL+['tools/Audit-Desktop.ps1'])
        else:
            for name in ['Build','Audit']:
                record(name,'NOT RUN','需要 Windows 與成功的前置檢查')
    built=WINDOWS and any(c['name']=='Build' and c['status']=='PASS' for c in checks)
    if trace:
        trace.record('after-build')
    for name,args in POLICY.items():
        if selected and name not in selected:
            continue
        if not built and (name not in PYTHON or name.endswith('policy') or name=='profile_validation'):
            record(name,'NOT RUN','需要成功建置的 Windows Desktop')
        elif name=='sign_approval' and not shutil.which('openssl'):
            record(name,'NOT RUN','OpenSSL unavailable')
        else:
            ok,log=test(name,args)
            if name in ENGINES:
                probe=re.search(r'RC16 probe PS=([0-9.]+) array=(True|False) legacyCount=(\d+) legacyFailure=(True|False)',log)
                if probe:
                    checks[-1]['detail']+=' · '+probe[0]
                    print(probe[0],flush=True)
    test('Gate tests',[PY,'tests/acceptance/test_gate.py'])
    test('RC28.7 evidence',[PY,'tests/acceptance/test_evidence.py'])
    test('Supplement',[PY,'tests/acceptance/supplement.py'])
    test('Phase 2G',[PY,'tests/acceptance/phase2g.py',str(out)])
    test('Phase 2H',[PY,'tests/acceptance/phase2h.py',str(out)])
    test('Phase 2I',[PY,'tests/acceptance/phase2i.py',str(out)])
    test('Phase 2J',[PY,'tests/acceptance/phase2j.py',str(out)])
    test('Explorer',[PY,'tests/test_explorer_ui.py'])
    ok,log=test('Desktop',[PY,'tests/test_desktop_ui.py'])
    if ok:
        evidence.update(line[5:].strip() for line in log.splitlines() if line.startswith('PASS '))
    if not opts.ci and not selected:
        states={c['status'] for c in checks if c['name'] in set(POLICY)|{'Desktop','Assets'}}
        record('Policy','FAIL' if 'FAIL' in states else 'PASS' if states=={'PASS'} else 'NOT RUN',
               '詳見各測試組及兩個 PowerShell 版本')
    data={'screens':{},'sizes':[],'passed':[]}
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'screens.json'
        ok,_=test('Visual',[PY,'tests/acceptance/visual.py',str(result)])
        if result.exists():
            data=json.loads(result.read_text(encoding='utf-8'))
        if ok and (set(data['passed'])!=EXTRA or len(data.get('metrics',[]))!=15 or len(data.get('workspaces',{}))!=15 or len(data.get('workspaceMetrics',[]))!=3):
            checks[-1].update(status='FAIL',detail='Visual evidence incomplete')
        if ok and set(data['passed'])==EXTRA:
            evidence.update(EXTRA)
    native={}
    digests={}
    alerts=[]
    from native_diagnostics import save,parse
    native_log=''
    native_build=None
    if built and (not selected or 'WPF / WebView2' in selected):
        if trace:
            trace.record('before-native')
        if mode=='local' and 'ODMS_CI_REFERENCE' in os.environ:
            from clipboard_retest import binaries
            native_build=binaries(ROOT)
        ok,native_log=test('WPF / WebView2',['dotnet','run','--project','tests/NativeAcceptance','--no-build','--no-restore'],optional=True,timeout=110,build=(revision,version))
        if ok:
            from native import collect, inspect_frames
            try:
                d=parse(native_log)
                if d['stage']!='complete' or 'exception' in d or d['clipboard'] not in ('PASS','OCCUPIED','CHANGED'):
                    raise ValueError('Missing final marker')
                native=collect(native_log,out,digests)
                if any(not v['environment'] for v in native.values()):
                    raise ValueError('Missing viewport')
                alerts=inspect_frames(native)
            except (ValueError,OSError,KeyError,TypeError,IndexError,OverflowError):
                native={}
                digests.clear()
                checks[-1].update(status='FAIL',detail='Invalid WebView2 evidence or completion marker')
            if native:
                checks[-1]['detail']=f"Runtime {d['runtime']} · {len(native)} captures · complete"
    elif not selected:
        record('WPF / WebView2','NOT RUN','需要成功建置的 Windows Desktop')
    native_check=next((c for c in checks if c['name']=='WPF / WebView2'),{'status':'NOT RUN'})
    diag=save(out,native_log,native_check,revision,version,mode)
    print('Native diagnostics:',out/'NativeDiagnostics.zip',diag['category'],diag['stage'],flush=True)
    if native and diag['clipboard']=='PASS':
        record('Windows DDL Clipboard','PASS','WebView2 → Windows · 5 synthetic definitions')
    elif not selected or 'WPF / WebView2' in selected:
        reason={'OCCUPIED':'剪貼簿已有內容，保留並略過','CHANGED':'剪貼簿狀態改變，保留並略過'}
        record('Windows DDL Clipboard','NOT RUN',reason.get(diag['clipboard'],'原生驗收未完成，請檢視診斷'))
    if opts.ci:
        for name,step in zip(ENGINES,('PS51','PS7')):
            if os.environ.get('GATE_'+step)!='success':
                record('CI '+name,'FAIL','Windows Actions engine step failed or missing')
    after=snapshot()
    record('Settings isolation','NOT RUN' if before is None or after is None else
           'PASS' if before==after else 'FAIL','desktop-window.json · 僅比較變更狀態，不保存個人內容')
    # Re-check after the long-running test suite. Never qualify a changed checkout.
    unchanged=(not dirty and revision==subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
               and not subprocess.check_output(['git','status','--porcelain','--untracked-files=no']))
    record('Checkout isolation','PASS' if unchanged else 'FAIL','驗收前後為同一份乾淨的受追蹤原始碼' if unchanged else '有檔案或提交變更，請核對後完整重跑')
    dirty=not unchanged
    errors=[c for c in checks if c['status']=='FAIL']
    if errors:
        (out/'failures.json').write_text(json.dumps(dict(revision=revision,errors=errors,nativeDiagnostics=diag),ensure_ascii=False,indent=2),encoding='utf-8')
    if selected:
        status='FAIL' if any(c['status']!='PASS' for c in checks) or not selected<={c['name'] for c in checks} else 'PASS'
        (out/'retry.json').write_text(json.dumps(dict(revision=revision,status=status,checks=checks,nativeDiagnostics=diag),indent=2),encoding='utf-8')
        from report import table, h, STYLE, native_panel
        report=out/'Retry.html'
        report.write_text('<!doctype html><meta charset="utf-8">'+STYLE+'<main><h1>重試 '+status+'</h1><p>Build '+revision[:12]+' · 只重試失敗項目及必要前置檢查。合併仍受阻，請重新執行完整驗收。</p>'+table('項目|狀態|依據',[(h(c['name']),h(c['status']),h(c['detail'])) for c in checks])+native_panel(diag)+'</main>',encoding='utf-8')
        print(status,report,flush=True)
        os.startfile(report)
        return int(status=='FAIL')
    for title,detail in [('Oracle 19c','需要獨立授權。沒有執行腳本或使用真實帳號。'),
                         ('Windows DPI','瀏覽器模擬無法替代原生多螢幕、剪貼簿及各種 DPI。'),
                         ('Stable','仍需簽章、乾淨 VM、安裝及回復驗收。')]:
        record(title,'NOT RUN',detail)
    rows=classify(catalog(),evidence)
    if not any(c['name']=='Supplement' and c['status']=='PASS' for c in checks):
        for row in rows:
            if row.get('supplement'):
                row['status']='NOT RUN'
    if any(c['status']=='FAIL' for c in checks) or any(
            c['status']!='PASS' for c in checks if c['name'] in {'Policy','Desktop','Audit','Build','Visual'}):
        rows[-1]['status']='NOT RUN'
    status=gate(checks,rows,data['screens'],data['sizes'])
    meta=dict(nativeDiagnostics=diag,nativePng=digests,native=native,nativeAlerts=alerts,mode=mode,version=version,revision=revision,dirty=dirty,utc=now.isoformat(timespec='seconds'),
              system=sys.platform,phase2e=[x for x in data['passed'] if x.startswith('2E.')],status=status,checks=checks,rows=rows,scenarios=SCENARIOS,
              sizes=data['sizes'],visual={k:{f:v[f] for f in ['drift','pct','grid']} for k,v in data['screens'].items()})
    meta.update(workspaceMetrics=data.get('workspaceMetrics',[]),pasteBounds=data.get('pasteBounds',[]),metrics=data.get('metrics',[]),history=history(out.parent,version),nextSteps=actions(meta))
    if alerts and status=='PASS':
        meta['status']=status='REVIEW'
    from review_evidence import advisory, tasks, verify_measurements
    meta['nativeBuild']=native_build
    if trace:
        meta['clipboardTrace']=dict(trace.data,renderer='V' if os.environ.get('ODMS_ACCEPTANCE_FIXED')=='1' else 'S')
    meta['evidenceAudit']=verify_measurements(meta,out)
    meta.update(decide(meta,ROOT/'artifacts'/'ci-reference.json',opts.ci_auto))
    meta['rc28Comparison']=advisory(meta,out)
    meta['nextSteps'].extend(tasks(meta))
    meta['clipboardStatus']=diag['clipboard']
    meta.setdefault('clipboardTrace',{})
    print('Required:',str(meta['requiredPassed'])+'/'+str(meta['requiredTotal']),
          'Functional:',meta['functionalParity'],'Environment:',meta['environmentStatus'],
          'Clipboard:',meta['clipboardAcceptance'],'Guard:',meta['clipboardGuard'] or '-',
          'Comparison:',meta['comparison'],meta['ciSource'],'PR:',meta['readiness'],'Stable:',meta['stable'],flush=True)
    (out/'acceptance.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
    summary_keys=('mode clipboardTrace clipboardStatus revision status readiness version stable nextSteps ciSource comparison differences '
                  'checkChanges nativeChanges environmentDetails incomplete releasePending baselineReview evidenceAudit clipboardGuard '
                  'functionalParity environmentStatus approvedWebView2 ciApprovedWebView2 clipboardAcceptance ciClipboardAcceptance '
                  'requiredPassed requiredTotal inventoryValid').split()
    (out/'summary.json').write_text(json.dumps({k:meta[k] for k in summary_keys},
        ensure_ascii=False,indent=2),encoding='utf-8')
    if WINDOWS and mode=='local' and meta['comparison']=='PROTECTED SKIP':
        from clipboard_retest import issue
        issue(out,meta,ROOT)
    from report import render
    report=out/'ODMS_Acceptance.html'
    report.write_text(render(meta,data['screens'],out,data),encoding='utf-8')
    print(status,report,flush=True)
    if opts.ci:
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf-8') as f:
            review=meta['baselineReview']
            f.write(f"### RC28.7 · Phase 2J.1–200 · {status}\n\nBuild {revision[:12]} · "
                    f"{meta['requiredPassed']}/{meta['requiredTotal']} required groups · "
                    f"{sum(r['status']=='PASS' for r in rows)}/200 requirements · "
                    f"{len(review['webReview'])} web and {len(review['nativeReview'])} native scenes to review. "
                    f"Functional {meta['functionalParity']} · Environment {meta['environmentStatus']} · "
                    f"Clipboard {meta['clipboardAcceptance']} · "
                    f"PR {meta['readiness']} · Stable {meta['stable']}. See acceptance artifact. No release approval.\n")
    elif WINDOWS:
        os.startfile(report)
    return int(status=='FAIL' or meta['readiness']=='BLOCKED')


if __name__=='__main__':
    sys.exit(main())
