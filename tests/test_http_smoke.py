"""Run only against the real LOCAL connector with ALL profiles disabled. Not run in authoring environment."""
from urllib.request import Request, urlopen, ProxyHandler, build_opener
from urllib.error import HTTPError
from getpass import getpass
import json
origin='http://127.0.0.1:18765'; token=getpass('Launch token (64 hex chars): ')
if len(token)!=64 or any(c not in '0123456789ABCDEF' for c in token):
 raise SystemExit('Invalid token format: copy only the 64 uppercase hex characters after #odms=.')
client=build_opener(ProxyHandler({}))
def call(path,expected,body=None,headers=None,method='POST'):
 h={'Content-Type':'application/json','Origin':origin,'X-ODMS-Token':token};h.update(headers or {})
 req=Request(origin+path,data=json.dumps(body or {}).encode() if method=='POST' else None,headers=h,method=method)
 try:
  with client.open(req,timeout=8) as r: status=r.status;data=r.read()
 except HTTPError as e:status=e.code;data=e.read()
 assert status==expected,(path,status,expected); print('PASS',method,path,status);return data
assert json.loads(call('/api/profiles',200))==[], 'Disable ALL profiles before running this smoke test'
call('/api/profiles',403,headers={'X-ODMS-Token':''})
call('/api/profiles',403,headers={'Origin':'https://untrusted.invalid'})
call('/api/profiles',403,headers={'Host':'untrusted.invalid:18765'})
call('/api/profiles',403,method='GET')
call('/api/profiles',403,headers={'Content-Type':'text/plain'})
call('/api/test',400,{'profileId':'NOT_CONFIGURED'})
call('/api/test',400,{'profileId':'NOT_CONFIGURED','sql':'SELECT 1 FROM DUAL'})
assert json.loads(call('/api/objects',400,{'profileId':'NOT_CONFIGURED','owner':'MOBADM','objectType':'TABLE','query':''}))['error']=='PROFILE_NOT_ALLOWED'
assert json.loads(call('/api/columns',400,{'profileId':'NOT_CONFIGURED','owner':'MOBADM','objectName':'F_STAFF','objectType':'TABLE'}))['error']=='PROFILE_NOT_ALLOWED'
call('/api/execute',404,{'profileId':'NOT_CONFIGURED'})
for path in ['/api/pilot/prepare','/api/pilot/run']:
 assert json.loads(call(path,400,{'profileId':'NOT_CONFIGURED'}))['error']=='PILOT_DISABLED'
 call(path,403,headers={'X-ODMS-Token':''})
call('/api/pilot/commit',404,{'profileId':'NOT_CONFIGURED'})
print('Smoke test passed; real Oracle identity, TCPS/NNE, grants, and query limits still require DEV testing.')
