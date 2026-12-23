"""Repair only the private acceptance interpreter. Never install into the launcher."""
import json
import os
from pathlib import Path
import stat
import subprocess
import sys
import time
import tempfile

ROOT = Path(__file__).resolve().parents[2]


def safe(path):
    if path.is_symlink() or (path.exists() and (
            not path.is_dir() or getattr(path.stat(), 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT)):
        raise ValueError('Unsafe acceptance directory')


def probe(exe, args):
    try:
        return subprocess.run([str(exe), '-I', *args], timeout=90, stdin=subprocess.DEVNULL,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0
    except (OSError, subprocess.TimeoutExpired):
        return False


def prepare(root, check=probe):
    folder = root / 'artifacts'
    env = folder / 'acceptance-venv'
    exe = env / 'Scripts' / 'python.exe'
    events = []
    for path in (folder, env, exe.parent):
        safe(path)
    folder.mkdir(exist_ok=True)
    def record(event):
        events.append(event)
        print('Acceptance:', event, flush=True)
        with tempfile.NamedTemporaryFile(dir=folder,mode='w',delete=False,encoding='utf-8') as log:
            json.dump(events,log)
        os.replace(log.name,folder / 'acceptance-bootstrap.json')
    def usable():
        script=('import pathlib,sys;sys.exit(not (sys.version_info>=(3,10) and '
                'sys.prefix!=sys.base_prefix and pathlib.Path(sys.prefix).resolve()==pathlib.Path(sys.argv[1]).resolve()))')
        if not check(exe, ['-c', script, str(env)]):
            return False
        pip = ['-m', 'pip', '--version']
        if check(exe, pip):
            return True
        record('ensurepip')
        return check(exe, ['-m', 'ensurepip', '--upgrade']) and check(exe, pip)
    record('check')
    if not (env.exists() and usable()):
        if env.exists():
            env.rename(folder / ('acceptance-venv.invalid-' + str(time.time_ns())))
            record('quarantine')
        record('create')
        if not check(sys.executable, ['-m', 'venv', str(env)]) or not usable():
            record('stop')
            raise RuntimeError('Cannot prepare acceptance venv')
    record('ready')
    return events


if __name__ == '__main__':
    os.chdir(ROOT)
    try:
        prepare(ROOT)
    except (OSError, ValueError, RuntimeError) as error:
        sys.exit('Acceptance bootstrap stopped: '+type(error).__name__+' · check Python, disk and directory permissions.')
