import unittest
from run import catalog, classify, gate
from visual import diff, Image, REFS, SIZES


class GateTests(unittest.TestCase):
    def setUp(self):
        self.rows=classify(catalog(),{x[k] for x in catalog() for k in ('test','extra','design') if k in x})
        self.checks=[dict(status='PASS')]
        self.views={k:dict(drift=0) for k in REFS}
        self.sizes=[[*size,view,[]] for size in SIZES for view in ['s1','s2','s0','generator']]

    def status(self):
        return gate(self.checks,self.rows,self.views,self.sizes)

    @unittest.skipUnless(__import__('os').name=='nt','Windows venv')
    def test_windows_pip_recovery(self):
        import tempfile, venv
        from pathlib import Path
        from bootstrap import prepare
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            venv.EnvBuilder(with_pip=False).create(str(root/'artifacts'/'acceptance-venv'))
            self.assertEqual(prepare(root),['check','ensurepip','ready'])
            self.assertEqual(prepare(root),['check','ready'])

    def test_repair(self):
        import tempfile
        from pathlib import Path
        from bootstrap import prepare
        for answer,want in [([True,False,True,True],['check','ensurepip','ready']),
                            ([False,True,True,True],['check','quarantine','create','ready']),
                            ([True,False,False,False],['check','ensurepip','quarantine','create','stop'])]:
            with tempfile.TemporaryDirectory() as tmp:
                root=Path(tmp)
                env=root/'artifacts'/'acceptance-venv'
                env.mkdir(parents=True)
                (env/'original').touch()
                def run(exe,args):
                    if 'venv' in args:
                        self.assertEqual(args[-1],str(env))
                    return answer.pop(0)
                if want[-1]=='stop':
                    with self.assertRaises(RuntimeError):
                        prepare(root,run)
                    import json
                    self.assertEqual(json.loads((env.parent/'acceptance-bootstrap.json').read_text()),want)
                else:
                    self.assertEqual(prepare(root,run),want)
                self.assertEqual(len(list(env.parent.glob('*/original'))),1)
                self.assertFalse(answer)

    def test_invalid_layout(self):
        from phase2f import valid
        row=dict(delta=1,gap=8,height=36,other=36,border=0,clipped=False,overflow=False,overlap=False)
        self.assertTrue(valid(row))
        for key,value in dict(delta=11.51,gap=9,border=1,other=33,clipped=True,overflow=True,overlap=True).items():
            self.assertFalse(valid({**row,key:value}))

    def test_missing(self):
        self.assertEqual('PASS',self.status())
        without_design=classify(catalog(),{x[k] for x in catalog() for k in ('test','extra') if k in x})
        self.assertEqual([x['id'] for x in without_design if x['status']=='NOT RUN'],
                         ['D62','D122','D146','D147','D148','D200'])
        self.rows=classify(self.rows,set())
        self.assertEqual('FAIL',self.status())

    def test_failure(self):
        self.checks.append(dict(status='FAIL'))
        self.assertEqual('FAIL',self.status())

    def test_incomplete(self):
        self.sizes.pop()
        self.assertEqual('FAIL',self.status())

    def test_baseline(self):
        self.views['home']['drift']=None
        self.assertEqual('FAIL',self.status())

    def test_visual(self):
        white=Image.new('RGB',(20,20),'white')
        self.assertEqual(0,diff(white,white)[0])
        self.assertEqual(100,diff(white,Image.new('RGB',(20,20),'black'))[0])
        for row in self.rows:
            row['status']='PASS'
        self.assertEqual('PASS',self.status())
        self.views['home']['drift']=10
        self.assertEqual('REVIEW',self.status())


    def test_comparison(self):
        from recovery import compare, projection, decide, REQUIRED
        from pathlib import Path
        from unittest.mock import patch
        meta=dict(revision='a'*40,version='3.1',dirty=False,mode='ci',status='REVIEW',
                  checks=[dict(name=n,status='PASS') for n in REQUIRED],
                  rows=self.rows,visual=self.views,sizes=self.sizes)
        ref=projection(meta)
        meta['mode']='local'
        self.assertEqual(compare(meta,ref),('MATCH',[]))
        self.assertEqual(compare(meta,None)[0],'MISSING')
        self.assertEqual(compare(meta,dict(ref,revision='b'*40))[0],'MISMATCH')
        self.assertEqual(compare(meta,dict(ref,items=None))[0],'INVALID')
        meta['checks'][0]['status']='FAIL'
        self.assertIn(meta['checks'][0]['name'],compare(meta,ref)[1])
        with patch.dict('os.environ',{},clear=True):
            self.assertEqual(decide(meta,Path('missing'))['readiness'],'BLOCKED')
            meta['checks'].pop(0)
            self.assertEqual(decide(meta,Path('missing'))['readiness'],'BLOCKED')

    def test_retry(self):
        from recovery import failed
        m=dict(mode='local',status='FAIL',revision='abc',dirty=False,
               checks=[dict(name='Policy',status='FAIL'),dict(name='Connector PS5.1',status='FAIL')])
        self.assertEqual(failed(m,'abc',False),{'Connector PS5.1'})
        for rev,dirty in [('def',False),('abc',True)]:
            with self.assertRaises(ValueError):
                failed(m,rev,dirty)
        for k in ('Build','arbitrary command'):
            m['checks'][1]['name']=k
            with self.assertRaises(ValueError):
                failed(m,'abc',False)

    def test_log(self):
        from recovery import diagnostic
        self.assertEqual(diagnostic('password=secret PROFILE_ID /private/person',1),'exit=1 · PROFILE_ID')

    def test_engine_isolation(self):
        from unittest.mock import patch
        from recovery import POLICY
        from run import execute
        import subprocess
        for key in ('Portable PS7','Portable PS5.1','Connector PS5.1','Connector PS7'):
            with patch.dict('os.environ',{'PSModulePath':'other-version'}), patch('subprocess.run') as child:
                child.return_value=subprocess.CompletedProcess([],0,'','')
                execute(key,POLICY[key])
                self.assertFalse(any(k.lower()=='psmodulepath' for k in child.call_args.kwargs['env']))

    def test_policy_inventory(self):
        from recovery import PROJECTS, PYTHON, POLICY
        from run import ROOT
        import re
        script=(ROOT/'tools/Test-Desktop.ps1').read_text(encoding='utf-8')
        self.assertEqual(set(re.findall(r"tests/(\w+Checks)",script)),set(PROJECTS))
        self.assertEqual(set(re.findall(r"test_(\w+)",script)),set(PYTHON)|{'desktop_ui','explorer_ui'})
        for item in ('Test-Connector.ps1','Test-Portable.ps1'):
            self.assertIn(item,script)
            self.assertTrue(any(item in str(cmd) for cmd in POLICY.values()))


    def test_additional_marker_required(self):
        rows=classify(catalog(),{x['test'] for x in catalog()})
        self.assertEqual(35,sum(x['status']=='NOT RUN' for x in rows))
        self.assertEqual(200,sum(x['status']=='PASS' for x in self.rows))

    def test_native_frames(self):
        import base64, io, tempfile
        from pathlib import Path
        from native import collect, distance, inspect_frames, SCENES
        with self.assertRaises(ValueError):
            distance(b'',b'')
        self.assertEqual(100,distance(bytes(2560),bytes([255])*2560))
        image=Image.new('RGB',(960,620),'white')
        buf=io.BytesIO()
        image.save(buf,format='PNG')
        def frame():
            return 'CAPTURE home '+base64.b64encode(buf.getvalue()).decode()
        with tempfile.TemporaryDirectory() as folder:
            out=Path(folder)
            for bad in ['',frame(),'CAPTURE ../file xxx','CAPTURE home !']:
                with self.assertRaises(ValueError):
                    collect(bad,out)
            image.paste('black',(0,0,230,450))
            buf=io.BytesIO()
            image.save(buf,format='PNG')
            with self.assertRaises(ValueError):
                collect(frame()+'\n'+frame(),out)
            data=collect('\n'.join(frame().replace('home',k) for k in SCENES),out)
            self.assertEqual(data['reopen']['repeat'],0)
            self.assertEqual(len(inspect_frames(data)),len(SCENES))

    def test_native_profile_isolation(self):
        from native import collect, inspect_frames, SCENES
        import base64,io,json,tempfile
        from pathlib import Path
        from unittest.mock import patch
        from visual import signature
        im=Image.new('RGB',(944,634),'white')
        im.paste('black',(0,0,420,620))
        data=io.BytesIO()
        im.save(data,format='PNG')
        encoded=base64.b64encode(data.getvalue()).decode()
        grid=base64.b64encode(signature(im)).decode()
        def evidence(scale=1,rail=66):
            return 'Runtime test\n'+'\n'.join(
                f'VIEW {s} 96 {scale} [944,634,{rail},0,1]\nCAPTURE {s} {encoded}' for s in SCENES)
        def profile(scene):
            return json.dumps([scene,944,634,['test',96.0,1.0,944,634,66,0,1]],separators=(',',':'))
        ref={profile(s):dict(grid=grid) for s in SCENES}
        with tempfile.TemporaryDirectory() as tmp:
            def run(log):
                with patch.object(Path,'read_text',return_value=json.dumps(dict(profiles=ref))):
                    return collect(log,Path(tmp))
            self.assertEqual(inspect_frames(run(evidence())),[])
            self.assertEqual(run(evidence(scale=1.25))['home']['decision'],'ENV DIFF')
            self.assertEqual(run(evidence(rail=212))['mapping']['decision'],'ENV DIFF')
            ref.pop(profile('mapping'))
            ref[profile('home')]['grid']=base64.b64encode(bytes(2560)).decode()
            frames=run(evidence())
            self.assertEqual(frames['mapping']['decision'],'MISSING')
            self.assertIsNone(frames['mapping']['drift'])
            self.assertEqual(frames['home']['decision'],'REVIEW')
            self.assertEqual(set(inspect_frames(frames)),{'home','mapping'})


    def test_environment_and_geometry(self):
        from recovery import compare, projection, decide, REQUIRED
        from pathlib import Path
        ci=dict(mode='ci',revision='b'*40,version='3.1',dirty=False,status='REVIEW',
                native={'home':dict(size=[1028,634],environment=['runtime A'])},
                checks=[dict(name=k,status='PASS') for k in REQUIRED],
                rows=self.rows,visual=self.views,sizes=self.sizes)
        other=dict(ci,mode='local',native={'home':dict(size=[1184,636],environment=['runtime B'])})
        self.assertEqual(compare(other,projection(ci))[0],'ENV DIFF')
        other['checks']=[dict(name='Build',status='FAIL')]
        self.assertEqual(compare(other,projection(ci))[0],'DIFF')
        self.sizes[0][-1].append('按鈕重疊')
        self.assertEqual(decide(ci,Path('missing'))['readiness'],'BLOCKED')

    def test_branch_vs_stable(self):
        import base64,json
        from review_evidence import reference_id
        from pathlib import Path
        from unittest.mock import patch
        from recovery import decide,projection,REQUIRED
        meta=dict(mode='ci',revision='a'*40,version='3.1',dirty=False,status='REVIEW',nativeAlerts=[],
                  evidenceAudit=dict(reference=reference_id(),web=True,native=True,diagnostics=True),
                  checks=[dict(name=k,status='PASS') for k in REQUIRED|{'Windows DDL Clipboard'}],native={
                      k:dict(decision='MATCH',size=[944,636],environment=['158.0.0.0',96,1,944,636,66,0,1],drift=0,repeat=0)
                      for k in __import__('native').SCENES},
                  rows=self.rows,visual=self.views,sizes=self.sizes)
        data=base64.b64encode(json.dumps(projection(meta)).encode()).decode()
        meta['mode']='local'
        with patch.dict('os.environ',{'ODMS_CI_REFERENCE':data}):
            state=decide(meta,Path('missing'))
            self.assertEqual(state['readiness'],'READY FOR REVIEW')
            self.assertEqual(state['stable'],'BLOCKED')
            meta['nativeAlerts']=['home']
            self.assertEqual(decide(meta,Path('missing'))['readiness'],'REVIEW')
            meta['dirty']=True
            self.assertEqual(decide(meta,Path('missing'))['readiness'],'BLOCKED')


class NativeDiagnosticTests(unittest.TestCase):
    def test_occupied_is_not_a_pass(self):
        from native_diagnostics import parse
        for why in ['occupied','changed']:
            d=parse(f'WPF Clipboard NOT RUN ({why})\nVIEW paste 96 1 [1184,636,212,0,1]')
            self.assertEqual(d['clipboard'],why.upper())
            self.assertEqual(len(d['views']),1)
            self.assertFalse(d['captures'])
            self.assertNotEqual(d['stage'],'complete')

    def test_timeout_partial_and_categories(self):
        from native_diagnostics import parse,classify
        for stage,code in [('foreground','FOCUS'),('handoff','FOCUS'),('host-policy','SAFETY_CHECK'),
                           ('verify-settings','WINDOW_STATE'),('capture-paste','CAPTURE_OR_VALIDATION')]:
            d=parse('STEP '+stage+' 350')
            self.assertEqual(classify(d,'FAIL'),code)
        d=parse('STEP open-generator 436\nTimeoutExpired')
        self.assertEqual(classify(d,'FAIL'),'TIMEOUT')
        self.assertEqual(d['stage'],'open-generator')
        self.assertEqual(classify(parse('RUNTIME_MISSING'),'NOT RUN'),'RUNTIME_MISSING')

    def test_diagnostic_bundle(self):
        import io,base64,tempfile,zipfile,json
        from pathlib import Path
        from PIL.PngImagePlugin import PngInfo
        from native_diagnostics import save
        from report import native_panel
        meta=PngInfo()
        meta.add_text('comment','PRIVATE_MARKER')
        buf=io.BytesIO()
        Image.new('RGB',(600,330)).save(buf,format='PNG',pnginfo=meta)
        encoded=base64.b64encode(buf.getvalue()).decode()
        for kind,name in [('FAULT_FRAME ','failure.png'),('CAPTURE mapping ','last-mapping.png')]:
            with tempfile.TemporaryDirectory() as folder:
                log='Runtime 159.0.4402.72\nSTEP handoff 356\nWPF PRIVATE_MARKER\nSTEP PRIVATE_MARKER 3\n'
                log+='FAULT handoff InvalidOperationException 80131509 132\n'+kind+encoded
                check={'status':'FAIL','detail':'exit=1'}
                result=save(Path(folder),log,check,'a'*40,'test','retry')
                self.assertIn('FOCUS',check['detail'])
                self.assertIn('80131509',native_panel(result))
                with zipfile.ZipFile(Path(folder)/'NativeDiagnostics.zip') as z:
                    self.assertEqual(set(z.namelist()),{'native-diagnostics.json',name})
                    self.assertEqual(json.loads(z.read('native-diagnostics.json')),result)
                    for key in z.namelist():
                        self.assertNotIn(b'PRIVATE_MARKER',z.read(key))

    def test_malformed_frames_and_private_data(self):
        from native_diagnostics import frame,parse
        self.assertEqual(frame('FAULT_FRAME !'),(None,None))
        self.assertEqual(frame('CAPTURE ../../unsafe AAA'),(None,None))
        self.assertNotIn('private',str(parse('Runtime private\nVIEW home private\nFAULT private InvalidOperationException 80000000 5')))

    def test_real_clipboard_marker(self):
        from native_diagnostics import parse
        d=parse('WPF Clipboard PASS (5 synthetic definitions)\nSTEP complete 12000')
        self.assertEqual((d['clipboard'],d['stage']),('PASS','complete'))


if __name__=="__main__":
    unittest.main()
