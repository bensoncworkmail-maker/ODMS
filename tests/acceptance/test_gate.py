import unittest
from run import catalog, classify, gate
from visual import diff, Image, REFS, SIZES


class GateTests(unittest.TestCase):
    def setUp(self):
        self.rows=classify(catalog(),{x['test'] for x in catalog()})
        self.checks=[dict(status='PASS')]
        self.views={k:dict(drift=0) for k in REFS}
        self.sizes=[[*size,view,[]] for size in SIZES for view in ['s1','s2','s0','generator']]

    def status(self):
        return gate(self.checks,self.rows,self.views,self.sizes)

    def test_missing(self):
        self.assertEqual('REVIEW',self.status())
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


if __name__=='__main__':
    unittest.main()
