"""Read-only prerequisite probes, no installs or PowerShell policy changes."""
import importlib.util
import os
import re
import shutil
import subprocess
import sys


def available(name, args, pattern):
    path=shutil.which(name)
    if not path:
        return False
    try:
        env={k:v for k,v in os.environ.items() if k.lower()!='psmodulepath'}
        proc=subprocess.run([path,*args],capture_output=True,timeout=25,env=env)
        return proc.returncode==0 and bool(re.search(pattern,proc.stdout.decode('utf-8','replace'),re.M))
    except (OSError,subprocess.TimeoutExpired):
        return False


def check(bootstrap=False):
    probes={'Git':available('git',['--version'],'git version'),
            'Python >=3.10':sys.version_info>=(3,10),
            'venv':importlib.util.find_spec('venv') is not None}
    if os.name=='nt':
        probes['.NET 10 SDK']=available('dotnet',['--list-sdks'],r'^10\.')
        probes['Windows Desktop Runtime 10']=available('dotnet',['--list-runtimes'],r'^Microsoft\.WindowsDesktop\.App 10\.')
        for engine,version in [('powershell.exe','5.1'),('pwsh.exe','7')]:
            probes[engine+' '+version]=available(engine,['-NoProfile','-NonInteractive','-Command',
                '$PSVersionTable.PSVersion.ToString()'],'^'+re.escape(version)+r'\.')
        probes['OpenSSL']=available('openssl',['version'],'OpenSSL')
    if not bootstrap:
        for name in ['PIL','playwright','openpyxl']:
            probes[name]=importlib.util.find_spec(name) is not None
    return probes


if __name__=='__main__':
    result=check('--bootstrap' in sys.argv)
    for name,ok in result.items():
        print('OK' if ok else 'MISSING',name)
    print('WebView2 runtime and Chromium startup are verified in the interactive tests.')
    if not result.get('pwsh.exe 7',True):
        print('Check PATH with where.exe pwsh. Install PowerShell 7 if needed, then reopen CMD.')
    sys.exit(int(not all(result.values())))
