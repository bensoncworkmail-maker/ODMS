"""Phase 2A. A fresh report per run, no authority to publish or contact Oracle."""
import argparse
import datetime
import json
import os
from pathlib import Path
import subprocess
import sys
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
EXTRA = {'generator','advanced','layout','collect','results'}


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
        row['status']=('NOT RUN' if row['test'] not in evidence else
                       'REVIEW' if row['scope']=='partial' else 'PASS')
    return rows


def gate(checks, rows, screens, sizes):
    if (not checks or any(c['status']=='FAIL' for c in checks)
            or len(rows)!=200 or any(x['status']=='NOT RUN' for x in rows)
            or set(screens)!={'home','generator','compare','map','strategy','results'}
            or len(sizes)!=32 or any(x['drift'] is None for x in screens.values())):
        return 'FAIL'
    if (any(c['status']!='PASS' for c in checks) or any(r['status']!='PASS' for r in rows)
            or any(x['drift']>3 for x in screens.values()) or any(s[-1] for s in sizes)):
        return 'REVIEW'
    return 'PASS'


def execute(name, args, timeout=300, optional=False):
    start=time.monotonic()
    print('CHECK',name,flush=True)
    try:
        result=subprocess.run(args,cwd=ROOT,capture_output=True,encoding='utf-8',
                              errors='replace',timeout=timeout,env={**os.environ,'PYTHONUTF8':'1'})
        code=result.returncode
        log=result.stdout+'\n'+result.stderr
    except (OSError, subprocess.TimeoutExpired) as exc:
        code,log=1,type(exc).__name__
    status='PASS' if code==0 else 'NOT RUN' if optional and code==77 else 'FAIL'
    if status!='PASS':
        print(log[-1500:],flush=True)
    return dict(name=name,status=status,seconds=round(time.monotonic()-start,1),
                detail=' '.join(str(x) if x!=PY else 'python' for x in args[:-1] if x!=PY or len(args)>1)
                if name=='Visual' else ' '.join('python' if x==PY else str(x) for x in args)),log


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--ci',action='store_true')
    opts=parser.parse_args()
    if not __debug__ or os.environ.get('PYTHONOPTIMIZE') or os.environ.get('ODMS_TEST_INLINE'):
        raise SystemExit('Use unoptimized Python and a routed desktop harness')
    if opts.ci and os.environ.get('GITHUB_ACTIONS')!='true':
        raise SystemExit('CI mode requires Actions')
    os.chdir(ROOT)
    revision=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
    dirty=bool(subprocess.check_output(['git','status','--porcelain','--untracked-files=no']))
    version=ET.parse('Version.props').findtext('.//Version')
    now=datetime.datetime.now(datetime.timezone.utc)
    out=ROOT/'artifacts'/'acceptance'/now.strftime('%Y%m%dT%H%M%S%fZ')
    out.mkdir(parents=True,exist_ok=False)
    checks=[]
    evidence=set()
    def record(name,status,detail):
        checks.append(dict(name=name,status=status,detail=detail,seconds=None))
    def test(name,args,**kwargs):
        check,log=execute(name,args,**kwargs)
        checks.append(check)
        return check['status']=='PASS',log
    if opts.ci:
        for name in ('Integrity','Baseline','Assets','Build','Policy','Audit'):
            result=os.environ.get('GATE_'+name.upper(),'missing')
            record(name,'PASS' if result=='success' else 'FAIL','GitHub Actions · '+result)
    else:
        for name,args in [('Integrity',['tools/source-integrity.py','--check']),
                          ('Baseline',['tests/test_baseline.py']),('Assets',['tools/build-webui.py','--check'])]:
            test(name,[PY,*args])
        if WINDOWS and all(c['status']=='PASS' for c in checks):
            ok,_=test('Build',SHELL+['tools/Build-Desktop.ps1'],timeout=1200)
            if ok:
                test('Policy',SHELL+['tools/Test-Desktop.ps1'],timeout=1200)
                test('Audit',SHELL+['tools/Audit-Desktop.ps1'])
        else:
            for name in ['Build','Policy','Audit']:
                record(name,'NOT RUN','需要 Windows 與成功的前置檢查')
            if not WINDOWS:
                for t in 'offline excel connected_ui diagnostics_ui pilot_ui commit_ui enterprise_ui journal_viewer sign_approval'.split():
                    test(t,[PY,'tests/test_'+t+'.py'])
    test('Gate tests',[PY,'tests/acceptance/test_gate.py'])
    ok,log=test('Desktop',[PY,'tests/test_desktop_ui.py'])
    if ok:
        evidence.update(line[5:].strip() for line in log.splitlines() if line.startswith('PASS '))
    data={'screens':{},'sizes':[],'passed':[]}
    with tempfile.TemporaryDirectory() as folder:
        result=Path(folder)/'screens.json'
        ok,_=test('Visual',[PY,'tests/acceptance/visual.py',str(result)])
        if result.exists():
            data=json.loads(result.read_text(encoding='utf-8'))
        if ok and set(data['passed'])==EXTRA:
            evidence.update(EXTRA)
    if WINDOWS and any(c['name']=='Build' and c['status']=='PASS' for c in checks):
        ok,log=test('WPF / WebView2',['dotnet','run','--project','tests/NativeAcceptance','--no-build','--no-restore'],optional=True,timeout=110)
        if ok:
            print(log,flush=True)
            checks[-1]['detail']=' · '.join(line for line in log.splitlines() if line.startswith(('WPF ','Runtime ')))
    else:
        record('WPF / WebView2','NOT RUN','需要成功建置的 Windows Desktop')
    for title,detail in [('Oracle 19c','需要獨立授權。沒有執行腳本或使用真實帳號。'),
                         ('Windows DPI','瀏覽器模擬無法替代原生多螢幕、剪貼簿及各種 DPI。'),
                         ('Stable','仍需簽章、乾淨 VM、安裝及回復驗收。')]:
        record(title,'NOT RUN',detail)
    rows=classify(catalog(),evidence)
    status=gate(checks,rows,data['screens'],data['sizes'])
    meta=dict(version=version,revision=revision,dirty=dirty,utc=now.isoformat(timespec='seconds'),
              system=sys.platform,status=status,checks=checks,rows=rows,scenarios=SCENARIOS,
              sizes=data['sizes'],visual={k:{f:v[f] for f in ['drift','pct']} for k,v in data['screens'].items()})
    (out/'acceptance.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2),encoding='utf-8')
    from report import render
    report=out/'ODMS_Acceptance.html'
    report.write_text(render(meta,data['screens']),encoding='utf-8')
    print(status,report,flush=True)
    if opts.ci:
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a',encoding='utf-8') as f:
            f.write(f"### Phase 2A · {status}\n\nBuild {revision[:12]} · {len(rows)} requirements. See acceptance artifact. No release approval.\n")
    elif WINDOWS:
        os.startfile(report)
    return int(status=='FAIL')


if __name__=='__main__':
    sys.exit(main())
