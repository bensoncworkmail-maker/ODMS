$ErrorActionPreference='Stop'
$report = dotnet list ODMS.sln package --vulnerable --include-transitive --format json | Out-String
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$data = $report | ConvertFrom-Json
if ($data.version -ne 1 -or -not $data.projects) { throw 'Unrecognized audit output' }
foreach ($p in $data.projects) {
  if ($p.problems) { throw 'Audit reported problems' }
  foreach ($f in $p.frameworks) {
    if (@($f.topLevelPackages | Where-Object { $_.vulnerabilities }).Count -or @($f.transitivePackages | Where-Object { $_.vulnerabilities }).Count) { throw 'Vulnerable package found' }
  }
}
