# Build existing generated assets, no Python required unless regenerating WebUI.
[CmdletBinding()]
param([switch]$RebuildWebUI,[switch]$Run)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) { throw '.NET 10 SDK required.' }
    if ($RebuildWebUI) { & python tools/build-webui.py; if ($LASTEXITCODE -ne 0) { throw 'WebUI build failed.' } }
    & dotnet restore ODMS.sln
    if ($LASTEXITCODE -ne 0) { throw 'Restore failed.' }
    & dotnet build ODMS.sln --no-restore -warnaserror
    if ($LASTEXITCODE -ne 0) { throw 'Build failed. Do not use an older binary as a substitute.' }
    Write-Host 'Build succeeded.'
    if ($Run) {
        Write-Host 'Launching ODMS Desktop. Close the Desktop window to return to PowerShell.'
        & dotnet run --project src/ODMS.Desktop/ODMS.Desktop.csproj --no-build --no-restore
        if ($LASTEXITCODE -ne 0) { throw 'Desktop exited with an error.' }
    } else {
        Write-Host 'Build only: no Desktop window will open. To launch:'
        Write-Host '  PowerShell: .\tools\Build-Desktop.ps1 -Run'
        Write-Host '  CMD: powershell.exe -NoProfile -File .\tools\Build-Desktop.ps1 -Run'
        Write-Host '  Or double-click Build-And-Run.cmd.'
    }
} finally { Pop-Location }
