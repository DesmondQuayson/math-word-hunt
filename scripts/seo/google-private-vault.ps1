param([ValidateSet('Protect','Unprotect','Check')][string]$Mode, [string]$Root)
$ErrorActionPreference = 'Stop'
try {
  if ($Mode -eq 'Check') {
    $taskAcl = Get-Acl -LiteralPath $Root
    $taskAllowed = @([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value, 'S-1-5-18', 'S-1-5-32-544')
    if (-not $taskAcl.AreAccessRulesProtected) { throw 'ACL' }
    foreach ($taskRule in $taskAcl.Access) {
      $taskSid = $taskRule.IdentityReference.Translate([System.Security.Principal.SecurityIdentifier]).Value
      if ($taskRule.AccessControlType -eq 'Allow' -and $taskSid -notin $taskAllowed) { throw 'ACL' }
    }
    [Console]::Out.Write('OK')
  } elseif ($Mode -eq 'Protect') {
    # Current Windows user's DPAPI. Plaintext passes only through a child pipe.
    $taskInput = [Console]::In.ReadToEnd()
    $taskProtected = ConvertTo-SecureString -String $taskInput -AsPlainText -Force
    [Console]::Out.Write((ConvertFrom-SecureString -SecureString $taskProtected))
  } else {
    $taskInput = [Console]::In.ReadToEnd()
    $taskProtected = ConvertTo-SecureString -String $taskInput
    [Console]::Out.Write([System.Net.NetworkCredential]::new('', $taskProtected).Password)
  }
} catch {
  [Console]::Error.Write('PRIVATE_VAULT_FAILED')
  exit 1
}
