"""Disposable checkout tests. Never alter the caller's files or Git index."""
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]


class Baseline(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(('GIT_', 'PYTHONOPTIMIZE'))}

    def command(self, *args, ok=True, optimize=''):
        r = subprocess.run(args, cwd=self.root, env=dict(self.env, PYTHONOPTIMIZE=optimize),
                           capture_output=True, text=True)
        self.assertEqual(r.returncode == 0, ok, r.stderr)
        return r.stderr

    def test_manifest(self):
        tool = [sys.executable, ROOT/'tools/source-integrity.py']
        self.command('git', 'init', '-q')
        (self.root/'tools').mkdir()
        tool[1] = shutil.copy(tool[1], self.root/'tools')
        for f in ['.gitignore', '.gitattributes']:
            shutil.copy(ROOT/f, self.root)
        cmd = self.root/'run.cmd'
        cmd.write_bytes(b'echo OK\n')
        self.command('git', 'add', '.')
        self.command(*tool, '--write')
        mf = self.root/'SHA256SUMS.txt'
        original = mf.read_bytes()
        self.command('git', 'add', mf.name)
        cmd.write_bytes(b'echo OK\r\n')
        self.command(*tool, '--check')
        for bad in [original*2, b'invalid\n', original.split(b'\n', 1)[1], original+b'extra\n']:
            mf.write_bytes(bad)
            self.command(*tool, '--check', ok=False)
        mf.write_bytes(original)
        cmd.write_bytes(b'changed')
        self.command(*tool, '--check', ok=False)
        cmd.write_bytes(b'<'*7+b' HEAD\n')
        self.assertIn('Conflict', self.command(*tool, '--write', ok=False))
        cmd.unlink()
        self.command(*tool, '--check', ok=False)
        cmd.write_bytes(b'echo OK\n')
        (self.root/'new.txt').touch()
        self.command('git', 'add', 'new.txt')
        self.command(*tool, '--check', ok=False)
        for name in ['execution-profiles.json', 'profiles.json', 'local.suo', 'commit-policy.json']:
            (self.root/name).write_text('{}')
            self.command('git', 'check-ignore', name)
            self.command('git', 'add', '-f', name)
            self.assertIn('Forbidden', self.command(*tool, '--write', ok=False))
            self.command('git', 'rm', '--cached', name)
        self.command('git', 'check-ignore', 'execution-profile.example.json', ok=False)

    def test_host_version_source(self):
        for host in ['Connector/OracleDataMaintenance.Connector.csproj', 'src/ODMS.Desktop/ODMS.Desktop.csproj']:
            project = ROOT / host
            xml = ET.parse(project)
            imports = [(project.parent / n.get('Project')).resolve() for n in xml.findall('Import')]
            self.assertEqual(imports.count(ROOT / 'Version.props'), 1)
            self.assertIsNone(xml.find('.//Version'))

    def test_editions(self):
        for name in ['Version.props', 'CHANGELOG.md', 'tools/build-webui.py', 'tools/review_bundle.py', 'ODMS_Offline.html', 'Connector/wwwroot/index.html']:
            target = self.root/name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy(ROOT/name, target)
        shutil.copytree(ROOT/'src/ODMS.WebUI', self.root/'src/ODMS.WebUI')
        offline = self.root/'ODMS_Offline.html'
        desktop = self.root/'src/ODMS.WebUI/dist/desktop/state.js'
        source = self.root/'src/ODMS.WebUI/modules/state.js'
        for flags, env in [([], ''), (['-O'], ''), (['-OO'], ''), ([], '1')]:
            args = [sys.executable, *flags, 'tools/build-webui.py', '--check']
            self.command(*args, optimize=env)
            offline.unlink()
            self.assertIn('Missing', self.command(*args, ok=False, optimize=env))
            self.assertFalse(offline.exists())
            desktop.write_bytes(b'changed')
            err = self.command(*args, ok=False, optimize=env)
            self.assertIn('Missing', err)
            self.assertIn('Stale', err)
            self.assertEqual(desktop.read_bytes(), b'changed')
            shutil.copy(ROOT/offline.name, offline)
            self.command(*args, ok=False, optimize=env)
            shutil.copy(ROOT/desktop.relative_to(self.root), desktop)
            previous = source.read_bytes()
            source.write_bytes(previous+b'\n// synthetic change')
            err = self.command(*args, ok=False, optimize=env)
            self.assertIn('Connector', err)
            self.assertIn('ODMS_Offline', err)
            self.assertIn('desktop', err)
            source.write_bytes(previous)


if __name__ == '__main__':
    unittest.main()
