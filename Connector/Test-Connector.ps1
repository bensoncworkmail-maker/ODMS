# Windows PowerShell 5.1+ / PowerShell 7. Requires .NET 10 SDK, no Oracle or Python.
# Default smoke uses disposable synthetic config, never modifies real settings/journal.
[CmdletBinding()]
param([switch]$ValidateLocalPolicy, [int]$ExpectedMajor=0)
if ($ExpectedMajor -and ($PSVersionTable.PSVersion.Major -ne $ExpectedMajor -or ($ExpectedMajor -eq 5 -and $PSVersionTable.PSVersion.Minor -ne 1))) { throw 'Incorrect engine' }
$ErrorActionPreference = 'Stop'
$dll = Join-Path $PSScriptRoot 'bin/Debug/net10.0/OracleDataMaintenance.Connector.dll'
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) { throw '.NET 10 SDK required.' }
if (-not (Test-Path -LiteralPath $dll)) { throw 'Build the Debug Connector first.' }
if ($ValidateLocalPolicy) {
    Push-Location $PSScriptRoot
    try {
        & dotnet $dll --validate-profiles
        if ($LASTEXITCODE -ne 0) { throw 'Local policy validation failed.' }
    } finally { Pop-Location }
    return
}
Add-Type -AssemblyName System.Net.Http
$root = Join-Path ([IO.Path]::GetTempPath()) ('odms-smoke-' + [Guid]::NewGuid().ToString('N'))
$proc = $null; $client = $null; $handler = $null; $token = $null
$origin = 'http://127.0.0.1:18765'
try {
    New-Item -ItemType Directory -Path (Join-Path $root 'wwwroot') | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'wwwroot/index.html') -Destination (Join-Path $root 'wwwroot/index.html')
    # Fictional target; missing password makes diagnostics stop before DNS.
    $profile = '[{"enabled":true,"id":"DEV_TEST","label":"Synthetic smoke","environment":"DEV","transport":"TCP_NNE","host":"db.example.invalid","port":1521,"service":"DEV","user":"ODMS_READ","passwordEnv":"ODMS_SMOKE_TEST_PASSWORD","expectedDbUniqueName":"DEV_TEST","expectedContainer":"DEV_PDB","expectedService":"dev","owners":["ODMS_TEST"]}]'
    [IO.File]::WriteAllText((Join-Path $root 'profiles.json'), $profile)
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = (Get-Command dotnet).Source
    $psi.Arguments = '"' + $dll + '"'
    $psi.WorkingDirectory = $root; $psi.UseShellExecute = $false; $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true; $psi.RedirectStandardError = $true
    # Remove inherited credentials / policy flags. No real environment or logs are copied.
    foreach ($key in @($psi.EnvironmentVariables.Keys)) {
        if ($key -match '^(ODMS_|ASPNETCORE_|DOTNET_CONTENTROOT$)') { $psi.EnvironmentVariables.Remove([string]$key) }
    }
    $psi.EnvironmentVariables['ASPNETCORE_CONTENTROOT'] = $root
    $psi.EnvironmentVariables['DOTNET_CONTENTROOT'] = $root
    $proc = [Diagnostics.Process]::Start($psi)
    $stderr = $proc.StandardError.ReadToEndAsync()
    $line = $proc.StandardOutput.ReadLineAsync()
    if (-not $line.Wait(20000)) { throw 'Isolated connector startup timed out.' }
    if (-not ($line.Result -cmatch '^Open locally \(private launch link\): http://127\.0\.0\.1:18765/#odms=([A-F0-9]{64})$')) { throw 'Isolated connector did not become ready. Stop the old Connector / check port 18765; no external process was stopped.' }
    $token = $Matches[1]
    $versionLine = $proc.StandardOutput.ReadLineAsync()
    $project = [xml](Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../Version.props'))
    $version = $project.SelectSingleNode('/Project/PropertyGroup/Version').InnerText
    if (-not $versionLine.Wait(5000) -or -not $versionLine.Result.StartsWith("ODMS v$version |")) { throw 'Unexpected startup version.' }
    $stdout = $proc.StandardOutput.ReadToEndAsync()
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.UseProxy = $false; $handler.AllowAutoRedirect = $false; $handler.UseCookies = $false
    $client = [System.Net.Http.HttpClient]::new($handler)
    # Allow cold startup for the initial unauthenticated HTML request only.
    # The ten-second limit for every API operation is unchanged.
    $client.Timeout = [TimeSpan]::FromSeconds(30)
    function Invoke-Smoke($Name, $Path, [int]$Expected, $Body='{}', $Method='POST', $RequestOrigin=$origin, $RequestToken=$token, $HostHeader='127.0.0.1:18765', $ContentType='application/json') {
        $req = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method), ($origin + $Path))
        $response = $null
        $deadline = [Threading.CancellationTokenSource]::new()
        try {
            $seconds = if ($Path -eq '/' -and $Method -eq 'GET' -and -not $RequestToken) { 30 } else { 10 }
            $deadline.CancelAfter([TimeSpan]::FromSeconds($seconds))
            $req.Headers.Host = $HostHeader
            if ($RequestOrigin) { [void]$req.Headers.TryAddWithoutValidation('Origin', $RequestOrigin) }
            if ($RequestToken) { [void]$req.Headers.TryAddWithoutValidation('X-ODMS-Token', $RequestToken) }
            if ($Method -eq 'POST') { $req.Content = [System.Net.Http.StringContent]::new($Body, [Text.Encoding]::UTF8, $ContentType) }
            $response = $client.SendAsync($req, $deadline.Token).GetAwaiter().GetResult()
            if ([int]$response.StatusCode -ne $Expected) { throw "$Name expected $Expected; got $([int]$response.StatusCode)" }
            Write-Host "PASS $Name ($Expected)"
            return $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        } catch {
            if ($deadline.IsCancellationRequested) { throw "Connector smoke timed out on $Name after $seconds seconds." }
            throw
        } finally { $deadline.Dispose(); if ($response) { $response.Dispose() }; $req.Dispose() }
    }
    $page = Invoke-Smoke 'versioned UI' '/' 200 -Method 'GET' -RequestToken ''
    if (-not $page.Contains('data-version="'+$version+'"') -or $page.Contains('__ODMS_HOST_REVISION__')) { throw 'Versioned UI mismatch.' }
    if ($env:GITHUB_SHA -and -not $page.Contains('data-revision="'+$env:GITHUB_SHA.Substring(0,12)+'"')) { throw 'Unexpected CI revision.' }
    function Assert-SmokeProfile([string]$Json) {
        # Preserve the outer JSON array on both editions, including [] and [null].
        $document = ConvertFrom-Json -InputObject ('{"items":' + $Json + '}') -ErrorAction Stop
        if ($document.items -isnot [array] -or $document.items.Length -ne 1) { throw 'PROFILE_COUNT' }
        $entry = $document.items[0]
        if ($entry -isnot [PSCustomObject] -or $entry.id -isnot [string] -or $entry.id -cne 'DEV_TEST') { throw 'PROFILE_ID' }
        $field = $entry.PSObject.Properties['pilotRoutines']
        if ($null -eq $field -or $field.Value -isnot [array] -or $field.Value.Length -ne 0) { throw 'PROFILE_ROUTINES' }
    }
    Assert-SmokeProfile '[{"id":"DEV_TEST","pilotRoutines":[]}]'
    foreach ($invalid in @('[]','[null]','{}','[{},{}]','[{"id":"OTHER","pilotRoutines":[]}]',
        '[{"id":"DEV_TEST"}]','[{"id":"DEV_TEST","pilotRoutines":null}]',
        '[{"id":"DEV_TEST","pilotRoutines":{}}]','[{"id":"DEV_TEST","pilotRoutines":[1]}]')) {
        try { Assert-SmokeProfile $invalid }
        catch { if ($_.Exception.Message -cmatch '^PROFILE_(COUNT|ID|ROUTINES)$') { continue }; throw }
        throw 'Negative profile test failed.'
    }
    $payload = Invoke-Smoke 'authorized profiles' '/api/profiles' 200
    $data = $payload | ConvertFrom-Json
    $legacyFailure = @($data).Count -ne 1 -or $data.id -cne 'DEV_TEST' -or @($data.pilotRoutines).Count -ne 0
    Write-Host "RC16 probe PS=$($PSVersionTable.PSVersion) array=$($data -is [array]) legacyCount=$(@($data.pilotRoutines).Count) legacyFailure=$legacyFailure"
    Assert-SmokeProfile $payload
    $null = Invoke-Smoke 'missing token' '/api/profiles' 403 -RequestToken ''
    $null = Invoke-Smoke 'wrong token' '/api/profiles' 403 -RequestToken ('0' * 64)
    $null = Invoke-Smoke 'wrong origin' '/api/profiles' 403 -RequestOrigin 'https://untrusted.invalid'
    $null = Invoke-Smoke 'missing origin' '/api/profiles' 403 -RequestOrigin ''
    $null = Invoke-Smoke 'wrong host' '/api/profiles' 403 -HostHeader 'untrusted.invalid:18765'
    $null = Invoke-Smoke 'GET blocked' '/api/profiles' 403 -Method 'GET'
    $null = Invoke-Smoke 'non-JSON blocked' '/api/profiles' 403 -ContentType 'text/plain'
    $null = Invoke-Smoke 'unknown profile' '/api/test' 400 -Body '{"profileId":"UNKNOWN"}'
    $null = Invoke-Smoke 'arbitrary SQL rejected' '/api/test' 400 -Body '{"profileId":"DEV_TEST","sql":"SELECT 1 FROM DUAL"}'
    $null = Invoke-Smoke 'duplicate JSON field rejected' '/api/test' 400 -Body '{"profileId":"DEV_TEST","profileId":"UNKNOWN"}'
    $null = Invoke-Smoke 'diagnostics unknown profile' '/api/diagnostics' 400 -Body '{"profileId":"UNKNOWN"}'
    $null = Invoke-Smoke 'diagnostics origin enforcement' '/api/diagnostics' 403 -RequestOrigin 'https://untrusted.invalid'
    $diag = Invoke-Smoke 'diagnostics missing password' '/api/diagnostics' 200 -Body '{"profileId":"DEV_TEST"}' | ConvertFrom-Json
    if ($diag.outcome -cne 'FAIL' -or @($diag.steps).Count -ne 10 -or $diag.steps[0].code -cne 'PASSWORD_NOT_CONFIGURED' -or @($diag.steps | Select-Object -Skip 1 | Where-Object status -ne 'NOT RUN').Count -ne 0) { throw 'Diagnostic did not stop before DNS.' }
    foreach ($path in @('/api/pilot/prepare','/api/pilot/run')) {
        $result = Invoke-Smoke 'direct execution blocked' $path 400 -Body '{"profileId":"DEV_TEST"}' | ConvertFrom-Json
        if ($result.error -cne 'PILOT_DISABLED') { throw 'Execution gate not enforced.' }
    }
    $null = Invoke-Smoke 'no arbitrary execute route' '/api/execute' 404
    Write-Host 'Smoke passed with synthetic settings. Real Oracle, IdP and transaction acceptance remain separate.'
} finally {
    $token = $null
    if ($client) { $client.Dispose() } elseif ($handler) { $handler.Dispose() }
    if ($proc) { if (-not $proc.HasExited) { $proc.Kill(); $proc.WaitForExit() }; $proc.Dispose() }
    if (Test-Path -LiteralPath $root) { Remove-Item -LiteralPath $root -Recurse -Force }
}
