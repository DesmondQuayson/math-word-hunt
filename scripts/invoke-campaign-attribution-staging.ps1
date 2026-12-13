param(
  [ValidateSet('identify', 'migrate', 'verify', 'smoke', 'review')] [string]$Stage = 'identify',
  [string]$Origin = '',
  [string]$ExpectCommit = '',
  [ValidateSet('off', 'on')] [string]$ExpectFlag = 'off',
  [string]$Projects = 'chromium,mobile-chrome,mobile-safari',
  [string]$EvidenceDir = '',
  [string]$VaultPath = (Join-Path $env:USERPROFILE '.mathnexa-secrets\phase7d-credentials.clixml')
)
# STAGING-ONLY launcher for social campaign attribution (migration 20261213100000 and
# the MVH_CAMPAIGN_ATTRIBUTION feature). Loads only the staging entries of the
# process-only credential vault (never *_LIVE_*, *_PRODUCTION_* or *_READONLY_*), runs
# one stage against the isolated staging project, and clears every variable afterwards.
#
#   -Stage identify  read-only: pooler database == staging, pending migrations, baseline
#   -Stage migrate   dry run, then apply 20261213100000 and verify it
#   -Stage verify    read-only: RLS, grants, function security, trigger
#   -Stage smoke     every database rule with one synthetic account; everything created is deleted
#   -Stage review    real browsers against -Origin, -ExpectFlag off or on (synthetic accounts, deleted),
#                    then the clean stage removes the landing rows it created and checks nothing is left
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/invoke-campaign-attribution-staging.ps1 -Stage identify
$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath $VaultPath)) { throw 'Credential vault is unavailable.' }
if ($Stage -eq 'review' -and [string]::IsNullOrWhiteSpace($Origin)) { throw 'The review stage needs -Origin <staging preview URL>.' }
function Open-SecureValue {
  param([Security.SecureString]$Secure)
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
}
$stagingNames = switch ($Stage) {
  'smoke' { @('SUPABASE_DB_PASSWORD', 'SUPABASE_SECRET_KEY', 'SUPABASE_PUBLISHABLE_KEY') }
  'review' { @('SUPABASE_SECRET_KEY', 'SUPABASE_PUBLISHABLE_KEY', 'VERCEL_AUTOMATION_BYPASS_SECRET', 'SUPABASE_DB_PASSWORD') }
  default { @('SUPABASE_DB_PASSWORD') }
}
$vault = Import-Clixml -LiteralPath $VaultPath
try {
  foreach ($entry in $vault.Values.PSObject.Properties) {
    if ($stagingNames -contains $entry.Name) {
      $plain = Open-SecureValue $entry.Value
      try { [Environment]::SetEnvironmentVariable($entry.Name, $plain, 'Process') } finally { $plain = $null }
    }
  }
  foreach ($name in $stagingNames) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, 'Process'))) { throw "The staging entry $name is not in the vault." }
  }
  Set-Location $repositoryRoot
  if ($Stage -eq 'review') {
    $env:STAGING_ORIGIN = $Origin
    $env:EXPECT_COMMIT = $ExpectCommit
    $env:EXPECT_FLAG = $ExpectFlag
    $env:REVIEW_PROJECTS = $Projects
    $env:EVIDENCE_DIR = $EvidenceDir
    & node --no-warnings scripts/review-campaign-attribution-staging.mjs
    $reviewExit = $LASTEXITCODE
    # Remove the landing rows the review created (and any left by an earlier run), then check.
    & node --no-warnings scripts/run-campaign-attribution-migration.mjs '--target=staging' '--stage=clean'
    $cleanExit = $LASTEXITCODE
    if ($reviewExit -ne 0) { exit $reviewExit }
    exit $cleanExit
  }
  & node --no-warnings scripts/run-campaign-attribution-migration.mjs '--target=staging' "--stage=$Stage"
  exit $LASTEXITCODE
} finally {
  foreach ($name in $stagingNames + @('STAGING_ORIGIN', 'EXPECT_COMMIT', 'EXPECT_FLAG', 'REVIEW_PROJECTS', 'EVIDENCE_DIR')) { [Environment]::SetEnvironmentVariable($name, $null, 'Process') }
  foreach ($entry in $vault.Values.PSObject.Properties) { if ($entry.Value -is [IDisposable]) { $entry.Value.Dispose() } }
  $vault = $null
}
