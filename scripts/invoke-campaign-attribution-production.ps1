param(
  [ValidateSet('identify', 'migrate', 'verify', 'check')] [string]$Stage = 'identify',
  [string]$VaultPath = (Join-Path $env:USERPROFILE '.mathnexa-secrets\phase7d-credentials.clixml')
)
# PRODUCTION launcher for the social campaign attribution migration (20261213100000).
# Loads exactly the production project ref and database password, plus the production
# service key and (if the vault holds it) the publishable key for the non-mutating
# check stage: never a staging entry, never a Stripe key. Runs one stage and clears
# every variable afterwards. No value is printed. Mirrors
# invoke-audit-closeout-migrations-production.ps1.
#
#   -Stage identify  READ ONLY: production identity, pending is exactly 20261213100000, baseline
#   -Stage migrate   dry run, then apply ONLY 20261213100000 and verify it
#   -Stage verify    READ ONLY: RLS, grants, function security, trigger, history aligned
#   -Stage check     non-mutating calls: invalid input refused before any write, browser key refused,
#                    row counts unchanged
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/invoke-campaign-attribution-production.ps1 -Stage identify
$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$stagingProjectRef = 'gcmuhzxkwvfireyrearl'
if (-not (Test-Path -LiteralPath $VaultPath)) { throw 'Credential vault is unavailable.' }
function Open-SecureValue {
  param([Security.SecureString]$Secure)
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
$names = @('SUPABASE_PRODUCTION_PROJECT_REF', 'SUPABASE_PRODUCTION_DB_PASSWORD')
$optional = @()
if ($Stage -eq 'check') { $names += 'SUPABASE_PRODUCTION_SECRET_KEY'; $optional += 'SUPABASE_PRODUCTION_PUBLISHABLE_KEY' }
$vault = Import-Clixml -LiteralPath $VaultPath
try {
  foreach ($entry in $vault.Values.PSObject.Properties) {
    if (($names + $optional) -contains $entry.Name) {
      $plain = Open-SecureValue $entry.Value
      try { [Environment]::SetEnvironmentVariable($entry.Name, $plain, 'Process') } finally { $plain = $null }
    }
  }
  foreach ($name in $names) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, 'Process'))) { throw "The production entry $name is not in the vault." }
  }
  $projectRef = $env:SUPABASE_PRODUCTION_PROJECT_REF.Trim().ToLowerInvariant()
  if ($projectRef -notmatch '^[a-z]{20}$') { throw 'Refusing: the vault production project ref is malformed.' }
  if ($projectRef -eq $stagingProjectRef) { throw 'Refusing: the vault production project ref is the staging project.' }
  Set-Location $repositoryRoot
  & node --no-warnings scripts/run-campaign-attribution-migration.mjs '--target=production' "--stage=$Stage"
  exit $LASTEXITCODE
} finally {
  foreach ($name in ($names + $optional)) { [Environment]::SetEnvironmentVariable($name, $null, 'Process') }
  foreach ($entry in $vault.Values.PSObject.Properties) { if ($entry.Value -is [IDisposable]) { $entry.Value.Dispose() } }
  $vault = $null
}
