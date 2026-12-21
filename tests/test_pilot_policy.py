"""Run after .NET Debug build. Temporary fictional profiles only; no DB/network."""
from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import json, os, subprocess
root=Path(__file__).resolve().parents[1]
dll=root/'Connector/bin/Debug/net10.0/OracleDataMaintenance.Connector.dll'
if not dll.is_file(): raise SystemExit('Build Connector (Debug) first.')
p=json.loads((root/'Connector/execution-profile.example.json').read_text());p['enabled']=True
c=json.loads((root/'Connector/execution-policy.example.json').read_text());c['enabled']=True
r=c['routines'][0];r.update(objectId=123,subprogramId=1,lastDdlTime='2026-01-01 12:00:00',reviewTicket='TEST-123',reviewedNoInternalCommitOrSideEffects=True)
def check(name, profile, policy, code):
    with TemporaryDirectory() as tmp:
        Path(tmp,'profiles.json').write_text(json.dumps([profile]),encoding='utf-8')
        if policy is not None: Path(tmp,'execution-policy.json').write_text(json.dumps(policy),encoding='utf-8')
        env=dict(os.environ);env['ASPNETCORE_CONTENTROOT']=tmp;env['DOTNET_CONTENTROOT']=tmp;env.pop('ODMS_ENABLE_EXECUTION_PILOT',None)
        out=subprocess.run(['dotnet',str(dll),'--validate-profiles'],cwd=tmp,env=env,capture_output=True,text=True,timeout=15)
        output=out.stdout+out.stderr
        assert code in output and out.returncode==(0 if code.startswith('PROFILE_VALIDATION_OK') else 2),(name,out.returncode,output)
        assert 'private launch link' not in output,name
        print('PASS',name)
check('missing policy defaults disabled',p,None,'PROFILE_VALIDATION_OK')
check('disabled policy',p,{'enabled':False,'routines':[]},'PROFILE_VALIDATION_OK')
check('valid isolated pilot config',p,c,'PROFILE_VALIDATION_OK')
for name,update in [('read account',{'user':'ODMS_READ'}),('UAT',{'environment':'UAT'}),('schema owner',{'owners':['ODMS_TEST','ODMS_EXEC_TEST']}),('AllAccessible',{'metadataScope':'AllAccessible','owners':[]})]:
    check(name,dict(p,**update),c,'PILOT_ROUTINE_NOT_APPROVED' if name!='UAT' else 'PILOT_ROUTINE_NOT_APPROVED')
for name,update,code in [('missing review',{'reviewedNoInternalCommitOrSideEffects':False},'PILOT_ROUTINE_NOT_APPROVED'),('missing ticket',{'reviewTicket':''},'PILOT_ROUTINE_NOT_APPROVED'),('unapproved object id',{'objectId':0},'PILOT_ROUTINE_NOT_APPROVED'),('injected routine name',{'name':'P;DELETE'},'PILOT_ROUTINE_NOT_APPROVED'),('missing success rule',{'resultParameter':'P_OTHER'},'PILOT_RESULT_RULE_REQUIRED'),('signature not allowed',{'arguments':[dict(r['arguments'][0],type='CLOB'),*r['arguments'][1:]]},'PILOT_SIGNATURE_INVALID')]:
    bad=deepcopy(c);bad['routines'][0].update(update);check(name,p,bad,code)
print('Pilot config checks complete; no database connection attempted.')
