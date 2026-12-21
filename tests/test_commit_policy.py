"""Requires local .NET 10 Debug build. All cases validate fictional local configs; no Oracle connection."""
from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import json, os, subprocess
root=Path(__file__).resolve().parents[1]
dll=root/'Connector/bin/Debug/net10.0/OracleDataMaintenance.Connector.dll'
if not dll.is_file(): raise SystemExit('Build Connector (Debug) first.')
p=json.loads((root/'Connector/execution-profile.example.json').read_text());p['enabled']=True
pilot=json.loads((root/'Connector/execution-policy.example.json').read_text());pilot['enabled']=True
r=pilot['routines'][0];r.update(objectId=123,subprogramId=1,lastDdlTime='2026-01-01 12:00:00',reviewTicket='ROLLBACK-123',reviewedNoInternalCommitOrSideEffects=True)
c=json.loads((root/'Connector/commit-policy.example.json').read_text());c['enabled']=True
c['approvals'][0].update(reviewTicket='COMMIT-123',integrationEvidence='INTEGRATION-123',phase4AIntegrationVerified=True,reviewedCommitAndBusinessChecks=True)
def check(name, policy, expected, pilot_config=None):
    with TemporaryDirectory() as tmp:
        Path(tmp,'profiles.json').write_text(json.dumps([p]),encoding='utf-8')
        Path(tmp,'execution-policy.json').write_text(json.dumps(pilot if pilot_config is None else pilot_config),encoding='utf-8')
        if policy is not None: Path(tmp,'commit-policy.json').write_text(json.dumps(policy),encoding='utf-8')
        env=dict(os.environ);env['ASPNETCORE_CONTENTROOT']=tmp;env['DOTNET_CONTENTROOT']=tmp
        for k in ('ODMS_ENABLE_EXECUTION_PILOT','ODMS_ENABLE_COMMIT_PILOT'):env.pop(k,None)
        proc=subprocess.run(['dotnet',str(dll),'--validate-profiles'],cwd=tmp,env=env,capture_output=True,text=True,timeout=15)
        output=proc.stdout+proc.stderr
        assert expected in output and proc.returncode==(0 if expected.startswith('PROFILE_VALIDATION_OK') else 2),(name,proc.returncode,output)
        assert 'private launch link' not in output,name
        print('PASS',name)
check('missing commit policy defaults disabled',None,'PROFILE_VALIDATION_OK')
check('disabled policy',{'enabled':False,'approvals':[]},'PROFILE_VALIDATION_OK')
check('separately approved config',c,'PROFILE_VALIDATION_OK')
check('pilot disabled',c,'COMMIT_POLICY_NOT_APPROVED',{'enabled':False,'routines':[]})
for name,update in [('missing integration evidence',{'integrationEvidence':''}),('phase 4A not verified',{'phase4AIntegrationVerified':False}),('commit not reviewed',{'reviewedCommitAndBusinessChecks':False}),('not separate review',{'reviewTicket':'ROLLBACK-123'}),('unknown routine',{'routineId':'OTHER'}),('other profile',{'profileId':'OTHER'}),('missing ticket',{'reviewTicket':''})]:
    bad=deepcopy(c);bad['approvals'][0].update(update);check(name,bad,'COMMIT_POLICY_NOT_APPROVED')
bad=deepcopy(c);bad['approvals'].append(deepcopy(bad['approvals'][0]));check('duplicate approval',bad,'COMMIT_POLICY_NOT_APPROVED')
bad=deepcopy(c);bad['allowArbitrarySql']=True;check('unknown field rejected',bad,'COMMIT_CONFIG_INVALID')
print('Commit configuration checks completed; no database connection attempted.')
