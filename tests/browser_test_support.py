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
