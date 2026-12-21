"""Offline reviewer utility. Requires Python 3 and OpenSSL. No network or credential persistence."""
import argparse, base64, datetime as dt, json, pathlib, re, subprocess, sys
p=argparse.ArgumentParser(description='Review and sign an ODMS DEV commit approval request (exact file bytes).')
p.add_argument('request',type=pathlib.Path);p.add_argument('private_key',type=pathlib.Path);a=p.parse_args()
raw=a.request.read_bytes()
if len(raw)>65536: sys.exit('Request too large')
try:
    d=json.loads(raw)
    if not (d['purpose'] in ('ODMS_DEV_COMMIT_V1','ODMS_DEV_COMMIT_V2') and d['environment']=='DEV' and re.fullmatch('[0-9A-F]{32}',d['planId'])): raise ValueError() 
    if dt.datetime.fromisoformat(d['expiresUtc'])<=dt.datetime.now(dt.timezone.utc): raise ValueError() 
    if not 1<=len(d['rows'])<=10: raise ValueError()
    if d['purpose']=='ODMS_DEV_COMMIT_V2' and not all(isinstance(d.get(k),str) and d[k].strip() and len(d[k])<=255 for k in ('operatorId','operatorSubject')): raise ValueError() 
except (ValueError,KeyError,TypeError,AssertionError): sys.exit('Invalid or expired approval request')
# ASCII escaping also neutralizes control characters in the terminal.
print(json.dumps(d,ensure_ascii=True,indent=2))
print('\nIndependently confirm the ticket, identity, values, latest business state and procedure review.\nDo not sign production, unapproved procedures, or if you are the same operator.')
if input('Type SIGN DEV '+d['planId']+': ')!='SIGN DEV '+d['planId']: sys.exit('Cancelled')
# Sign the exact bytes already reviewed, not a second read of a potentially changed file.
proc=subprocess.run(['openssl','dgst','-sha256','-sign',str(a.private_key.resolve())],input=raw,stdout=subprocess.PIPE,check=True)
print('Approval signature (Base64):\n'+base64.b64encode(proc.stdout).decode('ascii'))
