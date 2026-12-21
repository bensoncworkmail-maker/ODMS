# Verify a portable directory against its manifest. Integrity only, not publisher authentication.
[CmdletBinding()]
param([string]$Directory=$PSScriptRoot)
$ErrorActionPreference='Stop'
$base=(Resolve-Path -LiteralPath $Directory).ProviderPath.TrimEnd('\','/')
$manifest=Join-Path $base 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $manifest -PathType Leaf)) { throw 'Manifest missing.' }
if ((Get-Item -LiteralPath $manifest).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Manifest reparse point rejected.' }
$expected=@{}
foreach ($line in Get-Content -LiteralPath $manifest) {
    if ($line -cnotmatch '^([a-f0-9]{64})  ([A-Za-z0-9_. /-]+)$') { throw 'Invalid manifest line.' }
    $hash=$Matches[1]; $name=$Matches[2]
    if (($name.StartsWith('/') -or $name.EndsWith('/') -or $name.Contains('//') -or $name -match '(^|/)(\.|\.\.)(/|$)') -or $name -eq 'SHA256SUMS.txt' -or $expected.ContainsKey($name)) { throw 'Invalid or duplicate manifest path.' }
    $expected[$name]=$hash
}
if (-not $expected.ContainsKey('ODMS.Desktop.exe') -or -not $expected.ContainsKey('WebUI/index.html')) { throw 'Required manifest entries missing.' }
$entries=@(Get-ChildItem -LiteralPath $base -Recurse -Force)
foreach ($item in $entries) {
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse point rejected.' }
    if ($item.PSIsContainer) { continue }
    $name=$item.FullName.Substring($base.Length+1).Replace('\','/')
    if ($name -eq 'SHA256SUMS.txt') { continue }
    if ($name -match '(^|/)(execution-journal/|profiles\.json$|execution-profiles?\.json$|profile-drafts\.json$|[^/]+-policy\.json$|[^/]+\.(draft\.json|backup\.json|pfx|pem|key)$)') {
        throw 'Local configuration or key material is forbidden in a portable package.'
    }
    if (-not $expected.ContainsKey($name)) { throw "Unexpected file: $name" }
    if ((Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant() -cne $expected[$name]) { throw "Hash mismatch: $name" }
    $expected.Remove($name)
}
if ($expected.Count -ne 0) { throw 'Manifest entries missing from folder.' }
Write-Host 'PASS portable file integrity. SHA-256 does not authenticate the publisher.'
