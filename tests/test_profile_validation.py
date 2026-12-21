"""Run after dotnet build; no Oracle connection, no real config modification."""
from pathlib import Path
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET
import json, os, subprocess
from copy import deepcopy
root=Path(__file__).resolve().parents[1]
version=ET.parse(root/'Connector/OracleDataMaintenance.Connector.csproj').findtext('.//Version')
dll=root/'Connector/bin/Debug/net10.0/OracleDataMaintenance.Connector.dll'
if not dll.is_file(): raise SystemExit('Build Connector (Debug) first.')
profile={'enabled':True,'id':'MHR_DEV','label':'DEV test only','environment':'DEV','host':'db.example.invalid','port':9999,'service':'INTDEV','serverCertificateDn':'','user':'ODMS_READ','passwordEnv':'ODMS_MHR_DEV_PASSWORD','expectedDbUniqueName':'RDSCDB_A','expectedContainer':'INTDEV','expectedService':'intdev','owners':['MOBADM'],'proceduresView':'SYS.ALL_PROCEDURES','argumentsView':'SYS.ALL_ARGUMENTS','views':[],'transport':'TCP_NNE','connectNameType':'SERVICE_NAME','metadataScope':'ExplicitAllowlist'}

def check(name, config, code):
    with TemporaryDirectory() as tmp:
        Path(tmp,'profiles.json').write_text(json.dumps(config),encoding='utf-8')
        env=dict(os.environ);env['ASPNETCORE_CONTENTROOT']=tmp;env['DOTNET_CONTENTROOT']=tmp
        r=subprocess.run(['dotnet',str(dll),'--validate-profiles'],cwd=tmp,env=env,capture_output=True,text=True,timeout=15)
        output=r.stdout+r.stderr
        assert code in output and r.returncode==(0 if code.startswith('PROFILE_VALIDATION_OK') else 2),(name,r.returncode)
        if 'PROFILE_VALIDATION_OK' in output or 'See README' in output:
            assert f'v{version} ' in output or f'v{version})' in output,name
        assert 'private launch link' not in output,name
        print('PASS',name)
check('current TCP_NNE profile',[profile],'PROFILE_VALIDATION_OK')
check('SID',[dict(profile,connectNameType='SID')],'PROFILE_VALIDATION_OK')
check('AllAccessible',[dict(profile,metadataScope='AllAccessible',owners=[])],'PROFILE_VALIDATION_OK')
check('legacy TCPS',[{k:v for k,v in dict(profile,serverCertificateDn='CN=db.example.invalid').items() if k not in ('transport','connectNameType','metadataScope')}],'PROFILE_VALIDATION_OK')
for name, update, code in [
 ('no plaintext TCP',{'transport':'TCP'},'PROFILE_TRANSPORT_INVALID'),
 ('UAT no TCP_NNE',{'environment':'UAT'},'PROFILE_UAT_POLICY_RESTRICTED'),
 ('no PROD',{'environment':'PROD'},'PROFILE_ENVIRONMENT_NOT_ALLOWED'),
 ('unknown field',{'sql':'SELECT 1 FROM DUAL'},'PROFILE_JSON_INVALID_OR_UNSUPPORTED_FIELD'),
 ('no fake empty DN',{'transport':'TCPS'},'PROFILE_CERTIFICATE_DN_REQUIRED'),
 ('no password env collision',{'passwordEnv':'PATH'},'PROFILE_PASSWORD_ENV_INVALID'),
 ('no wildcard owner',{'owners':['*']},'PROFILE_OWNERS_INVALID'),
 ('AllAccessible not DBA views',{'metadataScope':'AllAccessible','owners':[],'proceduresView':'SYS.DBA_PROCEDURES'},'PROFILE_ALL_ACCESSIBLE_REQUIRES_ALL_VIEWS')]:
    check(name,[dict(profile,**update)],code)
print('Profile validation tests completed; no database connection attempted.')
