"""Real connector policy-only regression after Debug build; no database or real config."""
import os, subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parents[1]
dll=root/'Connector/bin/Debug/net10.0/OracleDataMaintenance.Connector.dll'
assert dll.is_file(), 'Build Debug connector first'
with TemporaryDirectory() as tmp:
    path=Path(tmp); (path/'profiles.json').write_text('[]',encoding='utf-8')
    env={k:v for k,v in os.environ.items() if not k.startswith(('ODMS_','ASPNETCORE_'))}
    env.update(ASPNETCORE_CONTENTROOT=tmp,DOTNET_CONTENTROOT=tmp,ODMS_ENABLE_EXECUTION_PILOT='YES',ODMS_ENABLE_COMMIT_PILOT='YES')
    def check(label,expected,code=0,args=('--validate-profiles',)):
        result=subprocess.run(['dotnet',str(dll),*args],cwd=tmp,env=env,capture_output=True,text=True,timeout=20)
        out=result.stdout+result.stderr
        assert result.returncode==code and expected in out and 'private launch link' not in out,label
        print('PASS',label)
    check('no policy remains read-only','executionAvailable=false; commitAvailable=false')
    check('unknown startup option does not start listener','UNKNOWN_STARTUP_ARGUMENT',2,('--invalid',))
    (path/'profiles.json').write_text('[{"enabled":false,"enabled":true}]',encoding='utf-8')
    check('duplicate profile field rejected','PROFILE_JSON_INVALID_OR_UNSUPPORTED_FIELD',2)
    (path/'profiles.json').write_text('[]',encoding='utf-8')
    for file,code in [('execution-policy.json','PILOT_CONFIG_INVALID'),('commit-policy.json','COMMIT_CONFIG_INVALID'),('governance-policy.json','GOVERNANCE_CONFIG_INVALID'),('enterprise-policy.json','ENTERPRISE_CONFIG_INVALID')]:
        p=path/file;p.mkdir();check('directory in place of policy is not missing: '+file,code,2);p.rmdir()
        p.write_text('null',encoding='utf-8');check('null policy rejected: '+file,code,2);p.unlink()
