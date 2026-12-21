"""Synthetic test: OpenSSL signs exactly the reviewed bytes; no real approval keys or database."""
from pathlib import Path
from tempfile import TemporaryDirectory
import datetime as dt, subprocess, json, base64, sys
root=Path(__file__).resolve().parents[1]
with TemporaryDirectory() as temp:
    p=Path(temp); private=p/'test.pem'; public=p/'public.pem'; request=p/'request.json'; signature=p/'sig.bin';
    subprocess.run(['openssl','genpkey','-algorithm','RSA','-pkeyopt','rsa_keygen_bits:3072','-out',str(private)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    subprocess.run(['openssl','pkey','-in',str(private),'-pubout','-out',str(public)],check=True,stdout=subprocess.DEVNULL)
    data={'purpose':'ODMS_DEV_COMMIT_V1','environment':'DEV','planId':'A'*32,'expiresUtc':(dt.datetime.now(dt.timezone.utc)+dt.timedelta(minutes=3)).isoformat(),'rows':[{'sourceRow':2,'values':{'P_ID':'000101'}}]}
    request.write_text(json.dumps(data),encoding='utf-8')
    cmd=[sys.executable,str(root/'tools/sign_approval.py'),str(request),str(private)]
    result=subprocess.run(cmd,input='SIGN DEV '+'A'*32+'\n',capture_output=True,text=True,check=True)
    signature.write_bytes(base64.b64decode(result.stdout.strip().splitlines()[-1],validate=True))
    verify=['openssl','dgst','-sha256','-verify',str(public),'-signature',str(signature),str(request)]
    assert subprocess.run(verify,capture_output=True).returncode==0; print('PASS exact-byte approval signature')
    request.write_text(json.dumps(dict(data,rows=[{'sourceRow':2,'values':{'P_ID':'000102'}}])),encoding='utf-8')
    assert subprocess.run(verify,capture_output=True).returncode!=0; print('PASS altered mapping fails signature verification')
    request.write_text(json.dumps(dict(data,environment='PROD')),encoding='utf-8')
    assert subprocess.run(cmd,input='',capture_output=True,text=True).returncode!=0; print('PASS signer refuses PROD')
    request.write_text(json.dumps(dict(data,expiresUtc='2000-01-01T00:00:00+00:00')),encoding='utf-8')
    assert subprocess.run(cmd,input='',capture_output=True,text=True).returncode!=0; print('PASS signer refuses expired request')
