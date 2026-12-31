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
from review_evidence import (CANDIDATE, env_diff, tasks, ORIGIN, BASELINES, baseline_review,
                             reference_id, verify_measurements, audit_ok, BASELINE_BUILD, LEGACY_BUILD, verify_source)

SHA='a'*40


def package(doc, names=('20261231T020917312272Z/acceptance.json',)):
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
        for name in names:
            z.writestr(name,json.dumps(doc))
    return buf.getvalue()


def frames(runtime='158.0.4370.61'):
    result={}
    for k in SCENES:
        w=944 if k in ('narrow','reopen') else (1028 if runtime=='158.0.4370.61' else 1184)
        result[k]=dict(environment=[runtime,96,1,w,636,212 if w==1184 else 66,0,1],
                       size=[w,636],decision='MATCH',drift=1)
    result['reopen']['repeat']=0
    return result


def fixture():
    return dict(revision=SHA,version='3.1.0-rc.28.6',dirty=False,mode='ci',status='REVIEW',
        evidenceAudit=dict(reference=reference_id(),web=True,native=True,diagnostics=True),
        checks=[dict(name=k,status='PASS') for k in sorted(REQUIRED|{'Windows DDL Clipboard'})],
        rows=[dict(id=f'D{i:02}',status='PASS') for i in range(1,201)],
        native=frames(),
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
        self.assertEqual(d['comparison'],'PROTECTED SKIP')
        self.assertEqual((d['functionalParity'],d['environmentStatus'],d['clipboardAcceptance']),
                         ('MATCH','APPROVED VARIANT','NOT RUN'))
        self.assertEqual(tasks(dict(self.local,**d))[0][-1],'B')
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

    def test_each_approved_pair_and_clipboard(self):
        for src in ('158.0.4370.61','159.0.4402.78'):
            for dst in ('158.0.4370.61','159.0.4402.78'):
                self.ci=fixture()
                self.ci['native']=frames(src)
                self.local=dict(deepcopy(self.ci),mode='local',native=frames(dst))
                if src!=dst:
                    self.local['native']['mapping']['drift']=3
                d=self.write()
                self.assertEqual(d['comparison'],'MATCH' if src==dst else 'APPROVED VARIANT')
                self.assertEqual(d['environmentStatus'],'APPROVED' if src==dst else 'APPROVED VARIANT')
                self.assertEqual((d['functionalParity'],d['clipboardAcceptance'],d['ciClipboardAcceptance']),
                                 ('MATCH','PASS','PASS'))
                self.assertEqual((d['readiness'],d['stable']),('READY FOR REVIEW','BLOCKED'))
                self.assertEqual(len(d['environmentDetails']),0 if src==dst else 8)
                self.assertFalse(any(t[0]=='CI' for t in tasks(dict(self.local,**d))))
                for why in ('CHANGED','OCCUPIED'):
                    self.protect(why)
                    blocked=self.write()
                    self.assertEqual(blocked['environmentStatus'],d['environmentStatus'])
                    self.assertEqual((blocked['functionalParity'],blocked['clipboardAcceptance'],
                                      blocked['readiness']),('MATCH','NOT RUN','REVIEW'))
                next(c for c in self.ci['checks'] if c['name']=='Windows DDL Clipboard')['status']='NOT RUN'
                self.assertEqual(self.write()['readiness'],'REVIEW')
                self.local=dict(deepcopy(self.ci),mode='local')
                next(c for c in self.local['checks'] if c['name']=='Windows DDL Clipboard')['status']='PASS'
                self.assertEqual(self.write()['readiness'],'REVIEW')

    def test_simultaneous_differences(self):
        self.local['native']=frames('159.0.4402.78')
        self.protect('CHANGED')
        self.local['rows'][10]['status']='REVIEW'
        d=self.write()
        self.assertEqual((d['functionalParity'],d['environmentStatus'],d['clipboardAcceptance']),
                         ('DIFF','APPROVED VARIANT','NOT RUN'))
        self.assertEqual(d['readiness'],'REVIEW')
        for key in ('native environment','D11','Windows DDL Clipboard'):
            self.assertIn(key,d['differences'])

    def test_unapproved_even_when_both_sides_agree(self):
        for idx,value in enumerate(['158.0.4370.62',120,1.25,1027,635,67,1,1.25]):
            for side in (self.ci,self.local):
                side['native']=frames()
                side['native']['mapping']['environment'][idx]=value
            d=self.write()
            self.assertEqual((d['functionalParity'],d['environmentStatus'],d['readiness']),
                             ('MATCH','UNAPPROVED','REVIEW'))
        self.ci['native']=frames()
        self.local['native']=frames('159.0.4402.78')
        self.local['native']['mapping']=self.ci['native']['mapping']
        self.assertEqual(self.write()['environmentStatus'],'UNAPPROVED')
        self.local['native']=frames('159.0.4402.78')
        self.local['native']['mapping']['drift']=3.01
        self.assertEqual(self.write()['readiness'],'BLOCKED')
        self.local['native']['mapping']['decision']='REVIEW'
        self.assertEqual(self.write()['readiness'],'REVIEW')
        self.local['native']=frames()
        self.local['native']['mapping']['drift']=2
        self.assertEqual(self.write()['comparison'],'DIFF')

    def test_strict_clipboard_recheck(self):
        from windows_session import prepare_clipboard, recheck
        from unittest.mock import Mock
        with patch('windows_session.clipboard_state',return_value='OCCUPIED'),patch('builtins.print'):
            self.assertFalse(prepare_clipboard(None,lambda:1,True))
            self.assertFalse(prepare_clipboard(None,lambda:3,True))
        with patch('windows_session.clipboard_state',side_effect=['BUSY','OCCUPIED','EMPTY']),patch('builtins.print'):
            self.assertTrue(prepare_clipboard(None,Mock(return_value=2),True))
        with patch('subprocess.call',side_effect=[1,2,0,255]):
            self.assertEqual([recheck() for _ in range(4)],[2,3,3,3])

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

    def test_authorized_profiles_and_preserved_legacy(self):
        from native import measurement
        here=Path(__file__).parent
        layout=loads((here/'layout.json').read_bytes())
        self.assertEqual(layout['_reference'],dict(build=BASELINE_BUILD,overrides={'compare':LEGACY_BUILD},
                                                  viewport=[1440,900],deviceScaleFactor=1,density=0,rail=212))
        self.assertEqual(hashlib.sha256(base64.b64decode(layout['compare'])).hexdigest(),
                         'c03786642af44473bb28ed3fa8e888e23e15d1410b8ecbb4c02e59df05dc673d')
        reference=loads((here/'native-reference.json').read_bytes())
        profiles=reference['profiles']
        self.assertEqual(reference['build'],LEGACY_BUILD)
        self.assertEqual(len(profiles),20)
        legacy={k:v for k,v in profiles.items() if 'source' not in v}
        self.assertEqual(hashlib.sha256(json.dumps(legacy,sort_keys=True).encode()).hexdigest(),
                         'b96d2195b7db68734ae06be94dce45ec6f005ce404bcecadb90a8323abf75dd0')
        for source,runtime,width,rail in [('ci','158.0.4370.61',1028,66),('local','159.0.4402.78',1184,212)]:
            for k in SCENES:
                w,r=(944,66) if k in ('narrow','reopen') else (width,rail)
                env=[runtime,96.0,1.0,w,636,r,0,1]
                key=json.dumps([k,w,636,env],separators=(',',':'))
                frame=profiles[key]
                self.assertEqual((frame['build'],frame['source']),(BASELINE_BUILD,source))
                grid=base64.b64decode(frame['grid'],validate=True)
                self.assertRegex(frame['imageSha256'],r'^[a-f0-9]{64}$')
                self.assertEqual(measurement(reference,k,[w,636],env,grid),('MATCH',0))
                for idx,val in enumerate(['159.0.4402.79',120,1.25,w-1,635,100,1,1.25]):
                    other=env.copy()
                    other[idx]=val
                    self.assertEqual(measurement(reference,k,[w,636],other,grid),('ENV DIFF',None))
                self.assertEqual(measurement(reference,k,[w,635],env,grid),('ENV DIFF',None))
                changed=bytes(255 if x<128 else 0 for x in grid)
                self.assertEqual(measurement(reference,k,[w,636],env,changed),('REVIEW',100))
        self.path.write_bytes(package(self.ci))
        for source in ('ci','local'):
            with self.assertRaises(ValueError):
                verify_source(self.path,source)

    def test_immutable_reference_required_on_both_sides(self):
        for side in ('ci','local'):
            for field in ('reference','web','native','diagnostics'):
                with self.subTest(side=side,field=field):
                    audit=getattr(self,side)['evidenceAudit']
                    with patch.dict(audit,{field:'0'*64 if field=='reference' else False}):
                        state=self.write()
                        self.assertEqual(state['readiness'],'BLOCKED')
                        self.assertEqual(state['stable'],'BLOCKED')
                        if side=='ci':
                            self.assertEqual(state['comparison'],'INVALID')
        self.assertFalse(audit_ok(dict(self.local['evidenceAudit'],native=1)))
        self.assertEqual(self.write()['readiness'],'READY FOR REVIEW')

    def test_three_percent_boundary(self):
        from native import distance
        for n,want in ((76,2.97),(77,3.01)):
            grid=bytes([23])*n+bytes([22])*(2560-n)
            self.assertEqual(distance(bytes(2560),grid),want)
        for value,ready in ((3,'READY FOR REVIEW'),(3.01,'REVIEW')):
            for side in (self.local,self.ci):
                side['visual']['results']['drift']=value
            self.assertEqual(self.write()['readiness'],ready)
        for side in (self.local,self.ci):
            side['visual']['results']['drift']=0
            side['native']['reopen']['repeat']=3.01
        self.assertEqual(self.write()['readiness'],'REVIEW')

    def test_recompute_from_saved_frames(self):
        from native import collect
        from PIL import Image
        folder=self.path.parent
        doc=self.local
        layout=loads(Path(__file__).with_name('layout.json').read_bytes())
        doc['visual']={k:dict(grid=layout[k],drift=0) for k in VIEWS}
        image=Image.new('RGB',(944,636),'white')
        image.paste('black',(0,0,260,636))
        buffer=io.BytesIO()
        image.save(buffer,format='PNG')
        payload=base64.b64encode(buffer.getvalue()).decode()
        log='Runtime 158.0.0.0\n'+'\n'.join(
            f'VIEW {k} 96 1 [944,636,66,0,1]\nCAPTURE {k} {payload}' for k in SCENES)
        for broken in (log+'\nVIEW home 96 1 [944,636,66,0,1]',
                       log.replace(' 96 1 ',' nan 1 '),log.replace('636,66','636,950')):
            with self.assertRaises(ValueError):
                collect(broken,folder)
        doc['nativePng']={}
        doc['native']=collect(log,folder,doc['nativePng'])
        self.assertTrue(all(f['decision']!='MATCH' for f in doc['native'].values()))
        stages='host-policy draft-guard clipboard-policy clipboard-guard clipboard-roundtrip workspace-isolation verify-settings complete'
        diag=doc['nativeDiagnostics']=dict(runtime='158.0.0.0',mode='local',revision=SHA,version=doc['version'],
            category='PASS',stage='complete',status='PASS',clipboard='PASS',steps=[[s,i] for i,s in enumerate(stages.split())],
            views=[[k,96,1,944,636,66,0,1] for k in SCENES],captures=list(SCENES))
        def valid():
            return audit_ok(verify_measurements(doc,folder))
        self.assertTrue(valid())
        for item,changes in ((diag,dict(stage='startup')),(diag,dict(mode='ci')),(diag,dict(revision='f'*40)),
                (diag,dict(runtime='159.0.0.1')),(diag,dict(views=diag['views'][1:])),(diag,dict(captures=[])),
                (diag,dict(steps=diag['steps'][:-2]+diag['steps'][-1:])),(diag,dict(clipboard='OCCUPIED')),
                (doc['visual']['results'],dict(drift=1)),(doc['visual']['home'],dict(grid='!')),
                (doc['native']['mapping'],dict(decision='MATCH',drift=0)),(doc['native']['reopen'],dict(repeat=1))):
            with self.subTest(change=next(iter(changes))),patch.dict(item,changes):
                self.assertFalse(valid())
        with patch.dict(diag,clipboard='OCCUPIED'):
            check=next(c for c in doc['checks'] if c['name']=='Windows DDL Clipboard')
            with patch.dict(check,status='NOT RUN'):
                self.assertFalse(valid())  # occupied cannot also have attempted the write
                with patch.dict(diag,steps=[s for s in diag['steps'] if s[0]!='clipboard-roundtrip']):
                    self.assertTrue(valid())
                with patch.dict(diag,clipboard='CHANGED'):
                    self.assertTrue(valid())
        for steps in (diag['steps']+[diag['steps'][3]], list(reversed(diag['steps'][:-1]))+diag['steps'][-1:]):
            with patch.dict(diag,steps=steps):
                self.assertFalse(valid())
        image.paste('white',(0,0,260,636))
        image.save(folder/'reopen.png')
        self.assertFalse(valid())
        with patch.dict(doc['nativePng'],reopen=hashlib.sha256((folder/'reopen.png').read_bytes()).hexdigest()):
            self.assertFalse(valid())
        (folder/'reopen.png').write_bytes(buffer.getvalue())
        with patch.dict(doc['nativePng'],home='0'*64):
            self.assertFalse(valid())
        (folder/'paste.png').unlink()
        self.assertFalse(valid())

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
            check,_=execute('RC28.6 evidence',[PY,'tests/acceptance/test_evidence.py'])
        self.assertIn('test_evidence.py:34',check['detail'])
        self.assertNotIn('private',check['detail'])
        self.assertNotIn('testdata',check['detail'])

    def test_clipboard_probe_never_opens_data_or_resets_content(self):
        from windows_session import prepare_clipboard
        from unittest.mock import Mock
        user=Mock(spec=['OpenClipboard','CountClipboardFormats','CloseClipboard'])
        user.OpenClipboard.side_effect=[False,True,True]
        user.CloseClipboard.return_value=True
        user.CountClipboardFormats.side_effect=[3,0]
        with patch('sys.stdout',io.StringIO()):
            self.assertTrue(prepare_clipboard(user,Mock(side_effect=[2,2])))
            self.assertEqual(user.CloseClipboard.call_count,2)
            user.OpenClipboard.side_effect=None
            user.CountClipboardFormats.side_effect=None
            user.CountClipboardFormats.return_value=1
            self.assertFalse(prepare_clipboard(user,lambda:3))
            self.assertTrue(prepare_clipboard(user,lambda:1))
            user.CloseClipboard.return_value=False
            with self.assertRaises(OSError):
                prepare_clipboard(user,lambda:1)

    def test_isolated_renderer(self):
        from windows_session import native_environment, expected_runtime, WIDTHS, fixed_folder
        for runtime,width in WIDTHS.items():
            ref=projection(self.ci)
            for k,v in ref['native'].items():
                w=944 if k in ('narrow','reopen') else width
                v.update(size=[w,636],environment=[runtime,96,1,w,636,212 if w==1184 else 66,0,1])
            self.assertEqual(expected_runtime(ref),runtime)
            os.environ.update(ODMS_ACCEPTANCE_FIXED='1',
                ODMS_CI_REFERENCE=base64.b64encode(json.dumps(ref).encode()).decode())
            args=[dict(os.environ),SHA,self.ci['version']]
            with patch('windows_session.fixed_folder',return_value='verified') as folder:
                actual=native_environment(*args)
                self.assertEqual(actual['WEBVIEW2_BROWSER_EXECUTABLE_FOLDER'],'verified')
                self.assertEqual(actual['ODMS_EXPECT_RUNTIME'],runtime)
                folder.assert_called_once_with(runtime)
                self.assertNotIn('WEBVIEW2_BROWSER_EXECUTABLE_FOLDER',os.environ)
                for extra in (dict(GITHUB_ACTIONS='true'),dict(WEBVIEW2_BROWSER_EXECUTABLE_FOLDER='foo')):
                    with self.assertRaises(ValueError):
                        native_environment(dict(args[0],**extra),*args[1:])
                for rev,ver in (('b'*40,args[2]),(SHA,'old')):
                    with self.assertRaises(ValueError):
                        native_environment(args[0],rev,ver)
                self.assertEqual(native_environment({},*args[1:]),{})
            with patch('subprocess.run') as ps:
                ps.return_value.stdout=b''
                ps.return_value.returncode=1
                with self.assertRaises(ValueError):
                    fixed_folder(runtime)
                with self.assertRaises(ValueError):
                    fixed_folder('../anything')
                ps.assert_called_once()
            ref['native']['paste']['environment'][1]=120
            with self.assertRaises(ValueError):
                expected_runtime(ref)

    def test_actual_and_expected_values_are_distinct(self):
        self.local['native']['home']['environment'][0]='159.0.4402.78'
        state=self.write()
        self.assertEqual(state['environmentDetails']['home'],[['WebView2','159.0.4402.78','158.0.4370.61']])
        self.assertEqual((state['readiness'],state['comparison']),('REVIEW','ENV DIFF'))
        self.local['native']=deepcopy(self.ci['native'])
        self.assertEqual(self.write()['environmentDetails'],{})
        self.local['mode']='ci'
        self.assertEqual(self.write()['readiness'],'REVIEW')

    def test_duplicate_signals_rejected(self):
        from native_diagnostics import parse
        log='WPF Clipboard NOT RUN (occupied)\nWPF Clipboard PASS (5 synthetic definitions)'
        self.assertEqual(parse(log)['clipboard'],'INVALID')
        self.assertEqual(parse('Runtime 158.0.0.0\nRuntime 159.0.0.0')['runtime'],'INVALID')
        self.assertEqual(parse('Runtime 158.0.0.0 beta')['runtime'],'INVALID')

    def test_catalog(self):
        root=Path(__file__).resolve().parents[2]
        rows=loads((root/'src/ODMS.WebUI/phase2j.json').read_bytes())
        self.assertEqual(len(rows),200)
        self.assertEqual(len({r[1] for r in rows}),200)
        self.assertTrue(all(len(r)==3 and all(r) for r in rows))
        self.assertEqual(len(set(r[0] for r in rows[100:])),10)



class ClipboardRetest(unittest.TestCase):
    """Only synthetic status records. Real PNG and diagnostic checks run in Evidence."""
    def setUp(self):
        import clipboard_retest as b
        self.b=b
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.folder=self.root/'artifacts'/'acceptance'/'20261231T010203000123Z'
        self.folder.mkdir(parents=True)
        ci=fixture()
        ci['checks'].extend(dict(name=k,status='NOT RUN') for k in b.RELEASE)
        self.ci=ci
        self.proof=ci['evidenceAudit']
        env=patch.dict(os.environ,ODMS_CI_REFERENCE=base64.b64encode(b.encode(projection(ci))).decode())
        env.start()
        self.addCleanup(env.stop)
        for p in [patch.object(b,'verify_measurements',return_value=self.proof),
                  patch.object(b,'checkout',return_value=(SHA,'b'*40,ci['version'])),
                  patch.object(b,'binaries',return_value='c'*64)]:
            p.start()
            self.addCleanup(p.stop)
        d=dict(deepcopy(ci),mode='local',system='win32',utc='2026-12-31T01:02:03+00:00',
               native=frames('159.0.4402.78'),nativeBuild='c'*64,clipboardStatus='OCCUPIED',
               clipboardTrace=dict(selection='F',renderer='S',events=[['before-native','OCCUPIED',False]]))
        d['nativeDiagnostics']=dict(mode=d['mode'],revision=SHA,version=d['version'],stage='complete',
                                    status='PASS',clipboard='OCCUPIED')
        next(c for c in d['checks'] if c['name']==b.CLIPBOARD)['status']='NOT RUN'
        d.update(decide(d,None))
        self.doc=d
        self.files={k:b'img' for k in b.FILES}
        self.files['acceptance.json']=b.encode(d)
        self.files['summary.json']=b.encode(d)
        self.files['native-diagnostics.json']=b.encode(d['nativeDiagnostics'])
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w') as z:
            z.writestr('native-diagnostics.json',self.files['native-diagnostics.json'])
        self.files['NativeDiagnostics.zip']=buf.getvalue()
        for name,data in self.files.items():
            (self.folder/name).write_bytes(data)

    def test_receipt_and_original_files(self):
        from contextlib import redirect_stdout
        b=self.b
        # DPAPI itself is covered in the Windows-only test.
        with patch.object(b,'protected',side_effect=lambda data,*_:data),redirect_stdout(io.StringIO()):
            b.issue(self.folder,dict(self.doc,checks=tuple(self.doc['checks'])),self.root)
            d,link,files=b.source(self.root)
            self.assertEqual((d,files),(self.doc,self.files))
            self.assertEqual(link['run'],self.folder.name)
            for name,data in files.items():
                path=self.folder/name
                path.write_bytes(data+b' ')
                with self.assertRaises(ValueError):
                    b.source(self.root)
                path.write_bytes(data)
            with patch.object(b,'binaries',return_value='e'*64),self.assertRaises(b.Rejected):
                b.source(self.root)
            with patch.object(b,'protected',return_value=b'bad'),self.assertRaises(b.Rejected):
                b.source(self.root)
            # Even an incomplete newer attempt invalidates eligibility of the old run.
            (self.folder.parent/'20261231T010203000124Z').mkdir()
            with self.assertRaises(b.Rejected):
                b.source(self.root)

    def test_full_rejections(self):
        b=self.b
        for key,value in [('version','3.1.0-rc.28.5'),('revision','d'*40),('dirty',True),('mode','retry'),
                          ('system','linux'),('clipboardStatus','PASS'),('readiness','READY FOR REVIEW'),
                          ('checks',self.doc['checks']*2),('rows',self.doc['rows'][:-1]),('status','FAIL')]:
            d=dict(self.doc,**{key:value})
            files=dict(self.files,**{'acceptance.json':b.encode(d),'summary.json':b.encode(d)})
            with self.subTest(field=key),self.assertRaises(b.Rejected):
                b.validate_full(d,self.folder,files,SHA,self.ci['version'])
        with patch.object(b,'verify_measurements',return_value={}),self.assertRaises(b.Rejected):
            b.validate_full(self.doc,self.folder,self.files,SHA,self.ci['version'])
        with patch.dict(os.environ,{},clear=True),self.assertRaises(b.Rejected):
            b.binding(self.root,self.folder,self.doc,self.files)

    def test_retest_preserves_original_and_failures(self):
        b=self.b
        original=b.encode(self.doc)
        steps='clipboard-policy foreground handoff restore-focus clipboard-guard clipboard-roundtrip complete'.split()
        diag=dict(mode='clipboard',steps=[[s,i] for i,s in enumerate(steps)],clipboard='PASS')
        record=dict(mode='clipboard',version=self.doc['version'],revision=SHA,nativeDiagnostics=diag,
                    native=deepcopy(self.doc['native']),settingsUnchanged=True,checkoutUnchanged=True,
                    checks=[dict(name=k,status='PASS') for k in ('WPF / WebView2',b.CLIPBOARD)],
                    clipboardTrace=dict(selection='B',renderer='S',events=[['before-native','EMPTY',False]]))
        def result():
            return b.adjudicate(self.doc,record,self.folder)
        self.assertEqual(result()['readiness'],'READY FOR REVIEW')
        self.assertEqual(result()['stable'],'BLOCKED')
        for why in ('OCCUPIED','CHANGED'):
            with patch.dict(diag,clipboard=why,steps=diag['steps'][:-2]+[diag['steps'][-1]]),patch.dict(record['checks'][1],status='NOT RUN'):
                self.assertEqual((result()['readiness'],result()['clipboardAcceptance']),('REVIEW','NOT RUN'))
        for item,diff in [(record,dict(revision='0'*40)),(record,dict(version='old')),
                         (record,dict(mode='retry')),(record,dict(settingsUnchanged=False)),
                         (record,dict(checkoutUnchanged=False)),(record,dict(native=frames())),
                         (record['native']['home'],dict(drift=3.01)),(record['native']['reopen'],dict(repeat=1)),
                         (record['clipboardTrace'],dict(renderer='V')),(diag,dict(clipboard='INVALID')),
                         (diag,dict(steps=diag['steps'][1:])),(record,dict(checks=record['checks']*2))]:
            with self.subTest(field=next(iter(diff))),patch.dict(item,diff),self.assertRaises(ValueError):
                result()
        with patch.object(b,'verify_measurements',return_value={}),self.assertRaises(b.Rejected):
            result()
        self.assertEqual(b.encode(self.doc),original)

    def test_process_binding(self):
        b=self.b
        log=('PROBE_START token\nSTEP clipboard-policy 0\nSTEP clipboard-guard 1\nWPF Clipboard PASS (5 synthetic definitions)'
             '\nPROBE_END token\nSTEP complete 2')
        b.check_transcript(log,'token')
        for bad in (log*2,log.replace('START','END'),log.replace('token','old'),log+'\nFAULT',
                    log.replace('clipboard-guard','other'),log.replace('WPF Clipboard','UNKNOWN')):
            with self.assertRaises(b.Rejected):
                b.check_transcript(bad,'token')

    def test_metadata_only_and_live_redaction(self):
        from windows_session import ClipboardTrace
        from unittest.mock import Mock
        from run import stream_native
        import sys
        user=Mock(spec=['OpenClipboard','CloseClipboard','CountClipboardFormats','GetClipboardSequenceNumber'])
        user.GetClipboardSequenceNumber.side_effect=[301222,301223]
        user.CountClipboardFormats.side_effect=[0,2]
        user.OpenClipboard.return_value=user.CloseClipboard.return_value=True
        trace=ClipboardTrace('B',user)
        with patch('sys.stdout',io.StringIO()) as out:
            trace.record('initial')
            trace.record('before-native')
            stream_native([sys.executable,'-c',"print('PRIVATE_MARKER');print('STEP clipboard-guard 123')"],dict(os.environ),10)
        self.assertIn('clipboard-guard',out.getvalue())
        self.assertNotIn('PRIVATE_MARKER',out.getvalue())
        self.assertNotIn('301222',out.getvalue()+json.dumps(trace.data))
        self.assertEqual(trace.data['events'],[['initial','EMPTY',False],['before-native','OCCUPIED',True]])

    @unittest.skipUnless(os.name=='nt','Windows current-user data protection')
    def test_windows_receipt(self):
        b=self.b
        raw=bytes(range(32))
        wrapped=b.protected(raw)
        self.assertNotEqual(raw,wrapped)
        self.assertEqual(b.protected(wrapped,True),raw)
        with self.assertRaises(b.Rejected):
            b.protected(wrapped[:16],True)


if __name__=='__main__':
    unittest.main()
