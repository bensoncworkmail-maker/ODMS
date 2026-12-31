from pathlib import Path
from tempfile import TemporaryDirectory
import os
_tmp=TemporaryDirectory(prefix='odms-ui-test-')
def temp_path(name): return str(Path(_tmp.name)/name)
def launch_chromium(playwright):
    executable=os.environ.get('ODMS_CHROMIUM') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)
    opts={'args':['--no-sandbox']}
    if executable:opts['executable_path']=executable
    return playwright.chromium.launch(**opts)

def fixture_csp(document):
    """Authorize only the explicit script bodies of a synthetic test document."""
    import base64, hashlib, re
    bodies = re.findall(r'<script>(.*?)</script>', document, re.S)
    hashes = ["'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'" for s in bodies]
    assert hashes and "script-src 'sha256-" in document
    return re.sub(r"script-src 'sha256-[^']+'", 'script-src '+' '.join(hashes),document,count=1)
