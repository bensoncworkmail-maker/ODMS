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
        if os.name=='nt':
            ctypes.set_last_error(0)
        count=user.CountClipboardFormats()
        if not count and os.name=='nt' and ctypes.get_last_error():
            raise OSError('Clipboard status unavailable')
        return 'OCCUPIED' if count else 'EMPTY'
    finally:
        if not user.CloseClipboard():
            raise OSError('Could not close clipboard')


def prepare_clipboard(user,choice,require_empty=False,observe=None):
    while True:
        state=clipboard_state(user)
        if observe:
            observe(state)
        print('Windows clipboard:',state,flush=True)
        if state=='EMPTY':
            return True
        print('Use an independent session with an empty clipboard for a full readback. '
              'No contents are saved or cleared. The final guard runs inside the test.',flush=True)
        action=choice()
        if action==1:
            return not require_empty
        if action!=2:
            return False


class ClipboardTrace:
    # Never copy contents, identifiers, format names or sequence numbers to a report.
    def __init__(self, selection, user=None):
        self.user=user if user is not None else ctypes.WinDLL('user32',use_last_error=True)
        self.previous=None
        self.data=dict(selection=selection,events=[])

    def record(self,stage,state=None):
        sequence=self.user.GetClipboardSequenceNumber()
        state=state or clipboard_state(self.user)
        changed=self.previous is not None and self.previous!=sequence
        self.previous=sequence
        event=[stage,state,changed]
        if stage=='preflight' and self.data['events'] and len(self.data['events'])>=8:
            self.data['events'][-1]=event
        else:
            self.data['events'].append(event)
        print('Clipboard /',stage,state,'(sequence changed)' if changed else '',flush=True)

    def prepare(self,strict):
        if not prepare_clipboard(self.user,recheck if strict else choice,strict,
                                 lambda state:self.record('preflight',state)):
            raise SystemExit('Clipboard check stopped. No clipboard data modified.')


def choice():
    return subprocess.call(['choice.exe','/C','CRQ','/T','20','/D','C','/M',
        'C continue with protection, R recheck clipboard, Q stop'])


def recheck():
    action=subprocess.call(['choice.exe','/C','RQ','/M','R recheck clipboard, Q stop'])
    return 2 if action==1 else 3


def approved_runtime(frames):
    """Require one complete approved environment. Never combine scenes across profiles."""
    from ci_reference import valid_frame
    from native import SCENES
    if not isinstance(frames,dict) or set(frames)!=set(SCENES) or not all(map(valid_frame,frames.values())):
        return None
    runtime=frames['home']['environment'][0]
    repeat=frames['reopen'].get('repeat')
    if runtime not in WIDTHS or type(repeat) not in (int,float) or not 0<=repeat<=3:
        return None
    for name,v in frames.items():
        w=944 if name in ('narrow','reopen') else WIDTHS[runtime]
        rail=212 if w==1184 else 66
        if (v['decision']!='MATCH' or v['size']!=[w,636] or
            v['environment']!=[runtime,96,1,w,636,rail,0,1]):
            return None
    return runtime


def expected_runtime(reference):
    from ci_reference import validate
    validate(reference)
    runtime=approved_runtime(reference['native'])
    if not runtime or reference['mode']!='ci' or reference['dirty'] is not False:
        raise ValueError('Not an approved session')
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
    strict=sys.argv[1:]==['--require-empty']
    if (os.name!='nt' or (sys.argv[1:] and not strict)
            or not prepare_clipboard(ctypes.WinDLL('user32',use_last_error=True),recheck if strict else choice,strict)):
        sys.exit(1)
