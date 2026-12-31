"""Phase 2J.101-200 regression. No credentials or network traffic."""
import base64
from copy import deepcopy
import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

from ci_reference import archive, github, loads, load_reference, VIEWS, REPO, LIMIT
from recovery import decide, REQUIRED, projection
from native import SCENES
from visual import SIZES
from review_evidence import CANDIDATE, env_diff, tasks, ORIGIN, BASELINES, baseline_review

SHA='a'*40


def package(doc, names=('20261231T020917312272Z/acceptance.json',)):
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
        for name in names:
            z.writestr(name,json.dumps(doc))
    return buf.getvalue()


def fixture():
    return dict(revision=SHA,version='3.1.0-rc.28.2',dirty=False,mode='ci',status='REVIEW',
        checks=[dict(name=k,status='PASS') for k in sorted(REQUIRED|{'Windows DDL Clipboard'})],
        rows=[dict(id=f'D{i:02}',status='PASS') for i in range(1,201)],
        native={k:dict(environment=['158.0.0.0',96,1,944,636,66,0,1],size=[944,636],decision='MATCH',drift=1,repeat=0) for k in SCENES},
        nativeAlerts=[],visual={k:dict(drift=3) for k in VIEWS},
        sizes=[[*size,k,[]] for size in SIZES for k in ('s1','s2','s0','generator')])


class Evidence(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'ci-reference.json'
        self.ci=fixture()
        self.local=deepcopy(self.ci)
        self.local['mode']='local'
        # Test malformed and over-limit strings in memory. Windows itself rejects a
        # 33,000-character process variable before the parser gets a chance to run.
        env=patch('os.environ',{})
        env.start()
        self.addCleanup(env.stop)

    def write(self):
        self.path.write_text(json.dumps(self.ci),encoding='utf-8')
        return decide(self.local,self.path)

    def test_embedded(self):
        data=base64.b64encode(json.dumps(projection(self.ci)).encode()).decode()
        self.path.write_text('{}')
        os.environ['ODMS_CI_REFERENCE']=data
        d=decide(self.local,self.path)
        self.assertEqual((d['ciSource'],d['comparison'],d['readiness'],d['stable']),
                         ('CMD / ENV','MATCH','READY FOR REVIEW','BLOCKED'))
        for broken in ('','%%%','A'*33000):
            os.environ['ODMS_CI_REFERENCE']=broken
            self.assertEqual(decide(self.local,self.path)['readiness'],'BLOCKED')

    def test_mismatches(self):
        for k,v in [('revision','f'*40),('version','older'),('dirty',True),('mode','local'),('mode','retry')]:
            self.ci=fixture()
            self.ci[k]=v
            self.assertEqual(self.write()['comparison'],'MISMATCH')
        self.ci=fixture()
        self.local['dirty']=True
        self.assertEqual(self.write()['readiness'],'BLOCKED')

    def test_validation(self):
        for k in ('native','checks','rows','sizes','visual'):
            self.ci=fixture()
            del self.ci[k]
            self.assertEqual(self.write()['comparison'],'INVALID')
        for key in ('checks','rows','sizes'):
            self.ci=fixture()
            self.ci[key][-1]=self.ci[key][0]
            self.assertEqual(self.write()['comparison'],'INVALID')
        self.ci=fixture()
        self.ci['visual']['results']['drift']=101
        self.assertEqual(self.write()['comparison'],'INVALID')
        with self.assertRaises(ValueError):
            loads('{"mode":"ci","mode":"local"}')

    def test_environment_and_occupied(self):
        self.local['native']['home']['environment'][0]='159.0.0.0'
        self.assertEqual(self.write()['comparison'],'ENV DIFF')
        next(c for c in self.local['checks'] if c['name']=='Windows DDL Clipboard')['status']='NOT RUN'
        d=self.write()
        self.assertEqual(d['nativeChanges'],{'home':['WebView2']})
        self.assertEqual(d['checkChanges'],[['Windows DDL Clipboard','NOT RUN','PASS']])
        self.assertEqual((d['comparison'],d['readiness']),('DIFF','REVIEW'))
        self.assertIsNone(d['clipboardGuard'])  # A skip without native evidence is unexplained.
        self.assertEqual(env_diff({},{}),['environment'])
        self.assertNotIn('Runtime',json.dumps(d))

    def protect(self, reason='OCCUPIED'):
        next(c for c in self.local['checks'] if c['name']=='Windows DDL Clipboard')['status']='NOT RUN'
        self.local['nativeDiagnostics']=dict(mode='local',revision=SHA,version=self.local['version'],
            stage='complete',status='PASS',clipboard=reason)

    def test_protected_skip_cannot_approve(self):
        for reason in ('OCCUPIED','CHANGED'):
            self.protect(reason)
            d=self.write()
            self.assertEqual((d['comparison'],d['clipboardGuard'],d['readiness'],d['stable']),
                             ('PROTECTED SKIP',reason,'REVIEW','BLOCKED'))
            self.assertEqual(d['requiredPassed'],d['requiredTotal'])
            self.assertEqual(d['checkChanges'],[['Windows DDL Clipboard','NOT RUN','PASS']])
        for key,value in [('revision','b'*40),('stage','startup'),('mode','retry'),
                          ('status','FAIL'),('clipboard','NOT RUN')]:
            with patch.dict(self.local['nativeDiagnostics'],{key:value}):
                self.assertEqual(self.write()['comparison'],'DIFF')
        next(c for c in self.ci['checks'] if c['name']=='Windows DDL Clipboard')['status']='NOT RUN'
        self.assertEqual(self.write()['readiness'],'REVIEW')

    def test_environment_with_protection(self):
        self.protect()
        for k,frame in self.local['native'].items():
            frame['environment'][0]='159.0.4402.78'
            if k not in ('narrow','reopen'):
                frame['environment'][3:6]=[1184,636,212]
                frame['size']=[1184,636]
        d=self.write()
        self.assertEqual(d['comparison'],'ENV DIFF')
        self.assertEqual(d['clipboardGuard'],'OCCUPIED')
        self.assertEqual(d['nativeChanges']['home'],['size','WebView2','width','rail'])
        self.assertEqual(d['nativeChanges']['reopen'],['WebView2'])
        self.assertEqual(d['readiness'],'REVIEW')
        self.local['native']['reopen']['repeat']=3.01
        self.assertEqual(self.write()['comparison'],'DIFF')
        self.local['native']['reopen']['repeat']=0
        self.local['visual']['map']['drift']=4
        self.assertEqual(self.write()['comparison'],'DIFF')
        self.local['visual']['map']['drift']=3
        next(c for c in self.local['checks'] if c['name']=='Policy')['status']='FAIL'
        d=self.write()
        self.assertEqual((d['comparison'],d['readiness']),('DIFF','BLOCKED'))
        self.assertEqual(d['incomplete'],['Policy'])

    def test_changed_scene_not_masked_by_environment(self):
        self.local['native']['home']['environment'][0]='159.0.4402.78'
        self.local['native']['mapping'].update(decision='REVIEW',drift=8)
        d=self.write()
        self.assertEqual(d['comparison'],'DIFF')
        self.assertIn('native / mapping',d['differences'])
        self.assertEqual(d['baselineReview']['nativeReview'],{'mapping':'REVIEW'})
        self.assertEqual(d['readiness'],'REVIEW')

    def test_baselines_are_immutable_inputs(self):
        self.assertTrue(baseline_review(self.local)['intact'])
        path=self.path.parent
        for name in BASELINES:
            (path/name).write_bytes(Path(__file__).with_name(name).read_bytes())
        for name in BASELINES:
            file=path/name
            original=file.read_bytes()
            file.write_bytes(original+b' ')
            d=baseline_review(self.local,path)
            self.assertEqual(d['changedFiles'],[name])
            with patch('review_evidence.baseline_review',return_value=d):
                self.assertEqual(self.write()['readiness'],'BLOCKED')
            file.unlink()
            self.assertFalse(baseline_review(self.local,path)['intact'])
            file.write_bytes(original)

    def test_incomplete_evidence_blocks(self):
        for field in ('rows','checks','sizes'):
            self.local[field]=deepcopy(self.ci[field])
            self.local[field][-1]=self.local[field][0]
            self.assertEqual(self.write()['readiness'],'BLOCKED')
            self.local[field]=deepcopy(self.ci[field])
        self.local['native']['reopen']['repeat']=None
        self.assertEqual(self.write()['readiness'],'REVIEW')
        self.local['native']['reopen']['repeat']=0
        self.local['mode']='retry'
        self.assertNotEqual(self.write()['readiness'],'READY FOR REVIEW')
        self.local['mode']='local'
        for key,value in [('drift',float('nan')),('environment',['bogus']),('size',[-1,636])]:
            with patch.dict(self.ci['native']['home'],{key:value}):
                self.assertEqual(self.write()['comparison'],'INVALID')
        for status in ('FAIL','NOT RUN'):
            next(c for c in self.ci['checks'] if c['name']=='Policy')['status']=status
            self.assertEqual(self.write()['readiness'],'BLOCKED')

    def test_candidate_never_approves(self):
        ref=loads(CANDIDATE.read_bytes())
        self.assertEqual(ref['revision'],ORIGIN)
        self.assertIs(ref['approved'],False)
        self.assertEqual(set(ref['web']),VIEWS)
        self.assertEqual(set(ref['native']),set(SCENES))
        for grid in [*ref['web'].values(),*(v['grid'] for v in ref['native'].values())]:
            self.assertEqual(len(base64.b64decode(grid,validate=True)),2560)
        self.assertEqual(self.write()['readiness'],'READY FOR REVIEW')
        for entry in (self.local,self.ci):
            entry['visual']['results']['drift']=3.01
            entry['rc28Comparison']=dict(approved=True,web=dict(results=0))
        d=self.write()
        self.assertEqual(d['readiness'],'REVIEW')
        self.assertEqual(tasks(dict(self.local,**d))[0][0],'results')

    def test_zip(self):
        file=self.path.with_name('ODMS-acceptance-'+SHA+'.zip')
        file.write_bytes(package(self.ci))
        self.assertEqual(decide(self.local,self.path)['ciSource'],'ZIP')
        for names in (['../acceptance.json'],['acceptance.json','20261231T020917312272Z/acceptance.json'],['other.json']):
            file.write_bytes(package(self.ci,names))
            self.assertEqual(decide(self.local,self.path)['comparison'],'INVALID')
        file.write_bytes(b'broken')
        self.assertEqual(decide(self.local,self.path)['readiness'],'BLOCKED')
        with self.assertRaises(ValueError):
            archive(package('a'*1_000_001))
        self.assertFalse((file.parent/'acceptance.json').exists())

    def test_no_reference(self):
        with patch('ci_reference.shutil.which',return_value='gh'),patch('ci_reference.github',side_effect=OSError) as gh:
            self.assertEqual(load_reference(self.local,self.path),(None,'NONE'))
            os.environ['ODMS_CI_FETCH']='0'
            self.assertEqual(decide(self.local,self.path,True)['comparison'],'MISSING')
            gh.assert_not_called()
            os.environ['ODMS_CI_FETCH']='1'
            self.assertEqual(decide(self.local,self.path,True)['ciSource'],'GITHUB UNAVAILABLE')
            gh.assert_called_once()

    def test_online_selection(self):
        payload=package(self.ci)
        run=dict(id=9,event='push',head_sha=SHA,status='completed',conclusion='success',
                 repository=dict(full_name=REPO),path='.github/workflows/desktop-dev.yml')
        item=dict(id=11,name='ODMS-acceptance-'+SHA,size_in_bytes=len(payload),expired=False,
                  digest='sha256:'+hashlib.sha256(payload).hexdigest())
        def api(path):
            if path.startswith('actions/workflows/desktop-dev.yml/runs?'):
                self.assertIn('head_sha='+SHA,path)
                return json.dumps(dict(workflow_runs=[run]))
            if path=='actions/runs/9/artifacts':
                return json.dumps(dict(artifacts=[item]))
            self.assertEqual(path,'actions/artifacts/11/zip')
            return payload
        self.assertEqual(github(SHA,api),self.ci)
        for change in (dict(event='pull_request'),dict(head_sha='a'*12),dict(repository=dict(full_name='other')),dict(path='other')):
            with patch.dict(run,change),self.assertRaises(ValueError):
                github(SHA,api)
        for change in (dict(status='queued'),dict(conclusion='failure')):
            with patch.dict(run,change):
                self.assertIsNone(github(SHA,api))
        with patch.dict(item,dict(expired=True)):
            self.assertIsNone(github(SHA,api))
        for change in (dict(size_in_bytes=LIMIT+1),dict(digest='sha256:'+'0'*64),dict(digest=None)):
            with patch.dict(item,change),self.assertRaises(ValueError):
                github(SHA,api)

    def test_sanitized_location(self):
        from run import execute, PY
        import subprocess
        trace='File "C:\\private\\test_evidence.py", line 34, in sample\nsecret=testdata'
        with patch('subprocess.run',return_value=subprocess.CompletedProcess([],1,'',trace)), patch('sys.stdout',io.StringIO()):
            check,_=execute('RC28.2 evidence',[PY,'tests/acceptance/test_evidence.py'])
        self.assertIn('test_evidence.py:34',check['detail'])
        self.assertNotIn('private',check['detail'])
        self.assertNotIn('testdata',check['detail'])

    def test_catalog(self):
        root=Path(__file__).resolve().parents[2]
        rows=loads((root/'src/ODMS.WebUI/phase2j.json').read_bytes())
        self.assertEqual(len(rows),200)
        self.assertEqual(len({r[1] for r in rows}),200)
        self.assertTrue(all(len(r)==3 and all(r) for r in rows))
        self.assertEqual(len(set(r[0] for r in rows[100:])),10)


if __name__=='__main__':
    unittest.main()
