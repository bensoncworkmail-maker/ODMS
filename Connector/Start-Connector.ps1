# Run locally, under a non-admin, trusted Windows account. No permanent credentials.
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$loaded = @()
try {
    if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) { throw 'Install the .NET 10 SDK first.' }
    # Validate with the built connector before asking for secrets.
    dotnet run --no-build --no-launch-profile --project OracleDataMaintenance.Connector.csproj -- --validate-profiles
    if ($LASTEXITCODE -ne 0) { throw 'Profile validation failed. Correct the configuration before entering passwords.' }
    $profiles = @(Get-Content -LiteralPath 'profiles.json' -Raw | ConvertFrom-Json)
    foreach ($p in $profiles) {
        if (-not $p.enabled) { continue }
        if ($p.environment -cnotin @('DEV','UAT') -or $p.passwordEnv -cnotmatch '^ODMS_[A-Z0-9_]+_PASSWORD$') { throw 'Invalid profile or password environment variable.' }
        if ($loaded -contains $p.passwordEnv) { continue }
        if ([Environment]::GetEnvironmentVariable($p.passwordEnv, 'Process')) { throw "Clear existing process secret $($p.passwordEnv) before using this launcher." }
        $secret = Read-Host "Enter database password for $($p.id) [$($p.user)@$($p.host):$($p.port)/$($p.service)]" -AsSecureString
        $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
        try {
            [Environment]::SetEnvironmentVariable($p.passwordEnv, [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr), 'Process')
            $loaded += $p.passwordEnv
        } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secret.Dispose() }
    }
    # Phase 6A does not activate direct execution, even with previously approved policies.
    Write-Host 'Phase 6A: direct execution and commit are disabled; no audit credential required.'
    # Prefer running the restore/build commands manually before entering secrets.
    dotnet run --no-build --no-launch-profile --project OracleDataMaintenance.Connector.csproj
    if ($LASTEXITCODE -ne 0) { throw 'Connector startup failed. Run dotnet restore and dotnet build first.' }
} finally {
    foreach ($name in $loaded) { [Environment]::SetEnvironmentVariable($name, $null, 'Process') }
    Pop-Location
}
