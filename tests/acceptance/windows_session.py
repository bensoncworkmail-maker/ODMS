"""Windows acceptance only. No installation, registry writes or clipboard content access."""
from pathlib import Path
import ctypes
import os
import subprocess
import sys

# Admin-provisioned Microsoft Fixed Version packages. Never derive a path or
# command from a downloaded report, a user profile or an arbitrary environment variable.
WIDTHS={'158.0.4370.61':1028,'159.0.4402.78':1184}


def clipboard_state(user):
    if not user.OpenClipboard(None):
        return 'BUSY'
    try:
        return 'OCCUPIED' if user.CountClipboardFormats() else 'EMPTY'
    finally:
        if not user.CloseClipboard():
            raise OSError('Could not close clipboard')


def prepare_clipboard(user,choice):
    while True:
        state=clipboard_state(user)
        print('Windows clipboard:',state,flush=True)
        if state=='EMPTY':
            return True
        print('Use an independent session with an empty clipboard for a full readback. '
              'No contents are saved or cleared. The final guard runs inside the test.',flush=True)
        action=choice()
        if action==1:
            return True
        if action!=2:
            return False


def choice():
    return subprocess.call(['choice.exe','/C','CRQ','/T','20','/D','C','/M',
        'C continue with protection, R recheck clipboard, Q stop'])


def expected_runtime(reference):
    from ci_reference import validate
    from native import SCENES
    validate(reference)
    runtime=reference['native']['home']['environment'][0]
    if runtime not in WIDTHS or reference['mode']!='ci' or reference['dirty'] is not False:
        raise ValueError('Not an approved session')
    for name in SCENES:
        v=reference['native'][name]
        w=944 if name in ('narrow','reopen') else WIDTHS[runtime]
        rail=212 if w==1184 else 66
        if (v['decision']!='MATCH' or v['size']!=[w,636] or
            v['environment']!=[runtime,96,1,w,636,rail,0,1]):
            raise ValueError('Unexpected CI viewport')
    return runtime


def fixed_folder(runtime):
    if runtime not in WIDTHS:
        raise ValueError('Unknown runtime')
    # Only in an isolated acceptance VM, with a complete package supplied by the
    # administrator. Do not download, unpack, configure permissions or change Evergreen.
    script=r"""
$ErrorActionPreference='Stop'
$p=[Environment]::GetFolderPath([Environment+SpecialFolder]::ProgramFiles)
foreach($leaf in @('ODMS-Acceptance','WebView2','RUNTIME_ID')) {
    $p=Join-Path $p $leaf
    $item=Get-Item -LiteralPath $p
    if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { exit 1 }
}
$exe=Get-Item -LiteralPath (Join-Path $p 'msedgewebview2.exe')
if (($exe.Attributes -band [IO.FileAttributes]::ReparsePoint) -or $exe.VersionInfo.ProductVersion -ne 'RUNTIME_ID') { exit 1 }
$signature=Get-AuthenticodeSignature -LiteralPath $exe.FullName
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(^|, )CN=Microsoft Corporation(,|$)') { exit 1 }
[Console]::OutputEncoding=[Text.Encoding]::UTF8
[Console]::Write($p)
"""
    p=subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',
        script.replace('RUNTIME_ID',runtime)],capture_output=True,timeout=40)
    path=Path(p.stdout.decode('utf-8-sig').strip())
    if p.returncode or not path.is_absolute() or path.name!=runtime or not path.is_dir():
        raise ValueError('Fixed runtime not available or not verified')
    return str(path)


def native_environment(env,revision,version):
    # The default path always uses the installed Runtime. The optional override
    # is scoped to one NativeAcceptance child and requires the pinned push reference.
    from ci_reference import load_reference
    if env.get('ODMS_ACCEPTANCE_FIXED')!='1':
        return env
    if env.get('GITHUB_ACTIONS')=='true' or 'ODMS_CI_REFERENCE' not in env:
        raise ValueError('Fixed version requires a pinned local acceptance session')
    ref,_=load_reference({'revision':revision},None)
    if ref['revision']!=revision or ref['version']!=version:
        raise ValueError('Different build')
    runtime=expected_runtime(ref)
    if any(k.upper().startswith('WEBVIEW2_') for k in env):
        raise ValueError('Unexpected WebView2 override')
    folder=fixed_folder(runtime)
    return dict(env,WEBVIEW2_BROWSER_EXECUTABLE_FOLDER=folder,ODMS_EXPECT_RUNTIME=runtime)


if __name__=='__main__':
    if os.name!='nt' or not prepare_clipboard(ctypes.windll.user32,choice):
        sys.exit(1)
