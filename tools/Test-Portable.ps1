$ErrorActionPreference='Stop'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('odms-package-test-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path (Join-Path $dir 'WebUI') -Force | Out-Null
try {
    Set-Content -LiteralPath (Join-Path $dir 'ODMS.Desktop.exe') -Value 'synthetic fixture' -Encoding ASCII
    Set-Content -LiteralPath (Join-Path $dir 'WebUI/index.html') -Value 'fixture' -Encoding ASCII
    $manifest=Join-Path $dir 'SHA256SUMS.txt'
    $lines=@(@('ODMS.Desktop.exe','WebUI/index.html') | ForEach-Object { "$( (Get-FileHash -LiteralPath (Join-Path $dir $_)).Hash.ToLowerInvariant())  $_" })
    Set-Content -LiteralPath $manifest -Value $lines -Encoding ASCII
    $verify=Join-Path $PSScriptRoot 'Verify-Portable.ps1'
    & $verify -Directory $dir
    function ExpectReject([string]$label) {
        $rejected=$false; try { & $verify -Directory $dir } catch { $rejected=$true }
        if (-not $rejected) { throw "Expected rejection: $label" }
        Write-Host "PASS $label"
    }
    foreach ($local in @('execution-profiles.json','WebUI/profiles.json','commit-policy.json','test.key')) {
        $path=Join-Path $dir $local
        Set-Content -LiteralPath $path -Value 'synthetic' -Encoding ASCII
        $entry="$( (Get-FileHash -LiteralPath $path).Hash.ToLowerInvariant())  $local"
        Set-Content -LiteralPath $manifest -Value ($lines+$entry) -Encoding ASCII
        ExpectReject 'local file even with valid checksum'
        Remove-Item -LiteralPath $path
    }
    Set-Content -LiteralPath $manifest -Value $lines -Encoding ASCII
    Add-Content -LiteralPath $manifest -Value $lines[0]; ExpectReject 'duplicate manifest entry'
    Set-Content -LiteralPath $manifest -Value ($lines+('0'*64+'  ../outside')) -Encoding ASCII; ExpectReject 'traversal manifest entry'
    Set-Content -LiteralPath $manifest -Value $lines -Encoding ASCII
    Set-Content -LiteralPath (Join-Path $dir 'extra.txt') -Value 'unexpected'; ExpectReject 'unexpected file'
    Remove-Item -LiteralPath (Join-Path $dir 'extra.txt')
    Set-Content -LiteralPath (Join-Path $dir 'WebUI/index.html') -Value 'changed'; ExpectReject 'modified file'
    Remove-Item -LiteralPath (Join-Path $dir 'WebUI/index.html'); ExpectReject 'missing file'
} finally { Remove-Item -LiteralPath $dir -Recurse -Force }
