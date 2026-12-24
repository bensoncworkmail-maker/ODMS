# Unsigned release candidate only. No stable/production release is approved by this script.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    $version=([xml](Get-Content -LiteralPath (Join-Path $root 'Version.props') -Raw)).Project.PropertyGroup.Version
    if ($version -cnotmatch '^\d+\.\d+\.\d+-rc\.\d+(?:\.\d+)?$') { throw 'Invalid RC version.' }
    $name="ODMS_Desktop_${version}_win-x64"
    $artifacts=Join-Path $root 'artifacts'
    $out=Join-Path $artifacts $name
    $zip="$out.zip"; $checksum="$zip.sha256"
    foreach ($path in @($out,$zip,$checksum)) { if (Test-Path -LiteralPath $path) { throw "Publish target exists: $path. Archive it before retrying." } }
    New-Item -ItemType Directory -Path $artifacts -Force | Out-Null
    $stage=Join-Path $artifacts ('.staging-'+[Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $stage | Out-Null
    $package=Join-Path $stage $name
    $archive=Join-Path $stage "$name.zip"
    # Restore/publish fresh to a unique folder; never publish into the source or local settings directory.
    & dotnet publish src/ODMS.Desktop/ODMS.Desktop.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=false -p:PublishTrimmed=false -o $package -warnaserror
    if ($LASTEXITCODE -ne 0) { throw 'Publish failed.' }
    $base=(Resolve-Path -LiteralPath $package).ProviderPath.TrimEnd('\','/')
    foreach ($item in Get-ChildItem -LiteralPath $base -Recurse -Force) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Publish contains a reparse point.' }
        if ($item.PSIsContainer) { if ($item.Name -in @('execution-journal','WebView2','Connector','bin','obj')) { throw 'Unexpected runtime/configuration directory.' }; continue }
        $relative=$item.FullName.Substring($base.Length+1).Replace('\','/')
        if ($relative -match '(^|/)(profiles[^/]*\.json|profile-drafts\.json|.*\.draft\.json|execution-profiles[^/]*\.json|.*policy[^/]*\.json|desktop-window\.json|.*\.(pfx|pem|key|log|user))$') { throw "Sensitive or unapproved output: $relative" }
        if ($item.Extension -eq '.json' -and $item.Name -notmatch '\.(deps|runtimeconfig)\.json$') { throw "Unexpected JSON output: $relative" }
    }
    foreach ($required in @('ODMS.Desktop.exe','WebUI/index.html','OfflineTools/ODMS_Offline.html','OfflineTools/Oracle_Connection_Profile_Generator_v2.0.1.html','OfflineTools/Oracle_Execution_Journal_Viewer_v2.2.1.html')) {
        if (-not (Test-Path -LiteralPath (Join-Path $base $required) -PathType Leaf)) { throw "Missing published asset: $required" }
    }
    $sourceUI=Join-Path $root 'src/ODMS.WebUI/dist/desktop'
    foreach ($file in Get-ChildItem -LiteralPath $sourceUI -File) {
        $published=Join-Path (Join-Path $base 'WebUI') $file.Name
        if ((Get-FileHash -LiteralPath $file.FullName).Hash -ne (Get-FileHash -LiteralPath $published).Hash) { throw "WebUI asset mismatch: $($file.Name)" }
    }
    foreach ($nameOfTool in @('ODMS_Offline.html','Oracle_Connection_Profile_Generator_v2.0.1.html','Oracle_Execution_Journal_Viewer_v2.2.1.html')) {
        if ((Get-FileHash -LiteralPath (Join-Path $root $nameOfTool)).Hash -ne (Get-FileHash -LiteralPath (Join-Path (Join-Path $base 'OfflineTools') $nameOfTool)).Hash) { throw "Offline asset mismatch: $nameOfTool" }
    }
    Copy-Item -LiteralPath (Join-Path $root 'tools/Verify-Portable.ps1') -Destination $base
    $readme=[IO.File]::ReadAllText((Join-Path $root 'docs/PORTABLE_README.txt'))
    [IO.File]::WriteAllText((Join-Path $base 'PORTABLE_README.txt'),$readme.Replace('__ODMS_VERSION__',$version))
    $lines=@(Get-ChildItem -LiteralPath $base -Recurse -Force -File | Sort-Object FullName | ForEach-Object {
        $relative=$_.FullName.Substring($base.Length+1).Replace('\','/')
        "$( (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant())  $relative"
    })
    Set-Content -LiteralPath (Join-Path $base 'SHA256SUMS.txt') -Value $lines -Encoding ASCII
    & (Join-Path $root 'tools/Verify-Portable.ps1') -Directory $base
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($base,$archive,[IO.Compression.CompressionLevel]::Optimal,$true)
    # Verify the actual archived bytes by extracting into a separate staging folder.
    $check=Join-Path $stage 'verify'
    [IO.Compression.ZipFile]::ExtractToDirectory($archive,$check)
    & (Join-Path $root 'tools/Verify-Portable.ps1') -Directory (Join-Path $check $name)
    $hash=(Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant()
    Set-Content -LiteralPath (Join-Path $stage "$name.zip.sha256") -Value "$hash  $name.zip" -Encoding ASCII
    Move-Item -LiteralPath $package -Destination $out
    Move-Item -LiteralPath $archive -Destination $zip
    Move-Item -LiteralPath (Join-Path $stage "$name.zip.sha256") -Destination $checksum
    Remove-Item -LiteralPath $stage -Recurse -Force
    Write-Host "UNSIGNED RC output: $zip"
    Write-Host "SHA-256: $hash"
    Write-Host 'WebView2 Evergreen Runtime is required. Windows/Oracle acceptance and signing remain mandatory before Stable.'
} finally { Pop-Location }
