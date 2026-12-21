"""Hash tracked working files. Only CMD checkouts have a CRLF conversion."""
import argparse
from hashlib import sha256
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = 'SHA256SUMS.txt'
LOCAL = re.compile(
    r'(^|/)(?:profiles|execution-profiles?|profile-drafts|(?:execution|commit|governance|enterprise)-policy)\.json$'
    r'|\.(?:suo|user|key|pem|pfx|draft\.json|backup\.json)$'
    r'|(^|/)(?:execution-journal|bin|obj|artifacts|\.vs|__pycache__)/', re.I)
MARKER = re.compile(rb'^(?:<{7}|>{7}|={7}|\|{7})(?:[ \t]|\r?$)', re.M)


def snapshot():
    paths = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT).decode().split('\0')
    lines = []
    for name in sorted(set(paths) - {'', MANIFEST}):
        if LOCAL.search(name) or '\n' in name or '\r' in name:
            raise SystemExit(f'Forbidden tracked path: {name!r}')
        path = ROOT / name
        if path.is_symlink() or not path.is_file():
            raise SystemExit(f'Missing or unsupported source: {name}')
        data = path.read_bytes()
        if name.endswith('.cmd'):
            data = data.replace(b'\r\n', b'\n')
        if b'\0' not in data and MARKER.search(data):
            raise SystemExit(f'Conflict marker: {name}')
        lines.append(f'{sha256(data).hexdigest()}  {name}\n')
    return ''.join(lines).encode()


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--write', action='store_true')
    mode.add_argument('--check', action='store_true')
    args = parser.parse_args()
    path = ROOT / MANIFEST
    if path.is_symlink():
        raise SystemExit('Manifest cannot be a symlink')
    expected = snapshot()
    if args.write:
        path.write_bytes(expected)
    elif not path.is_file() or path.read_bytes() != expected:
        # Exact comparison also rejects duplicates, malformed lines and extra paths.
        actual = path.read_bytes() if path.is_file() else b''
        for line in sorted(set(expected.splitlines()) - set(actual.splitlines())):
            print('Missing or changed:', line[66:].decode())
        raise SystemExit('Invalid source manifest. Review tracked changes before regeneration.')
    print('PASS source integrity:', expected.count(b'\n'), 'files')


if __name__ == '__main__':
    main()
