# Run locally in Windows PowerShell. No signing credential is posted to chat or committed.
$ErrorActionPreference = 'Stop'
$repo = 'Mathside-webapp/wordside'
$gitEnv = 'android-signing'
$dir = Join-Path $env:USERPROFILE 'Wordside-Production-Signing'
$key = Join-Path $dir 'wordside-release.jks'
$encryptedPassword = Join-Path $dir 'password.dpapi'
$cert = Join-Path $dir 'wordside-cert.der'
$alias = 'wordside'
$gh = (Get-Command gh -ErrorAction SilentlyContinue)
$kt = (Get-Command keytool -ErrorAction SilentlyContinue)
if (!$gh) { throw 'Install the official GitHub CLI using: winget install --id GitHub.cli -e ; then open a new PowerShell window.' }
if (!$kt) { throw 'Java keytool is not on PATH. Install or locate your existing JDK (no Android Studio needed).' }
& $gh.Source auth status --hostname github.com
if ($LASTEXITCODE -ne 0) {
  & $gh.Source auth login --hostname github.com --web --git-protocol https
  if ($LASTEXITCODE -ne 0) { throw 'GitHub sign-in did not complete.' }
}
$admin = & $gh.Source api "repos/$repo" --jq '.permissions.admin'
if ($LASTEXITCODE -ne 0 -or $admin -ne 'true') { throw "Sign in as the administrator of $repo." }
& $gh.Source api "repos/$repo/environments/$gitEnv" --jq '.name'
if ($LASTEXITCODE -ne 0) { throw "Create the $gitEnv environment in GitHub repository Settings first." }
New-Item -ItemType Directory -Path $dir -Force | Out-Null
function Plain([Security.SecureString]$secure) {
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Set-WordsideSecret([string]$name,[string]$value) {
  $start = New-Object Diagnostics.ProcessStartInfo
  $start.FileName = $gh.Source
  $start.Arguments = "secret set $name --repo $repo --env $gitEnv"
  $start.UseShellExecute = $false
  $start.RedirectStandardInput = $true
  $proc = [Diagnostics.Process]::Start($start)
  try {
    $proc.StandardInput.Write($value)
    $proc.StandardInput.Close()
    $proc.WaitForExit()
    if ($proc.ExitCode -ne 0) { throw "Failed to store $name. Run this script again; the same signing key will be reused." }
  } finally { $proc.Dispose() }
}
try {
  if (Test-Path $key) {
    if (!(Test-Path $encryptedPassword)) { 
      $secure = Read-Host 'Enter the EXISTING Wordside production keystore password' -AsSecureString
    } else { $secure = Get-Content $encryptedPassword | ConvertTo-SecureString }
    $password = Plain $secure
    Write-Host 'Reusing the existing permanent key. No new signing identity will be generated.'
  } else {
    Write-Host 'Choose a NEW strong password (at least 16 characters) and save it in your password manager.'
    $secure = Read-Host 'New signing password (input is hidden)' -AsSecureString
    $confirmation = Read-Host 'Confirm signing password' -AsSecureString
    $password = Plain $secure
    if ($password.Length -lt 16 -or $password -cne (Plain $confirmation)) { throw 'Passwords must match and have at least 16 characters. No key was generated.' }
  }
  $env:WORDSIDE_LOCAL_SIGNING_PASSWORD = $password
  if (!(Test-Path $key)) {
    & $kt.Source -genkeypair -keystore $key -storetype JKS -alias $alias -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Wordside Android Release,O=Wordside,C=PH' -storepass:env WORDSIDE_LOCAL_SIGNING_PASSWORD -keypass:env WORDSIDE_LOCAL_SIGNING_PASSWORD
    if ($LASTEXITCODE -ne 0) { throw 'Key generation failed.' }
  }
  & $kt.Source -exportcert -keystore $key -alias $alias -storepass:env WORDSIDE_LOCAL_SIGNING_PASSWORD -file $cert
  if ($LASTEXITCODE -ne 0) { throw 'Keystore password or alias validation failed. No GitHub secrets were changed.' }
  $secure | ConvertFrom-SecureString | Set-Content -LiteralPath $encryptedPassword
  $fingerprint = (Get-FileHash -LiteralPath $cert -Algorithm SHA256).Hash.ToLowerInvariant()
  # Refuse to rotate a previously installed production signing identity.
  $existing = $null
  try { $existing = Invoke-RestMethod 'https://wordside.pages.dev/mobile/latest.json' -ErrorAction Stop } catch {
    if ($_.Exception.Response -and [int]$_.Exception.Response.StatusCode -ne 404) { throw 'Cannot verify the existing public release. Stop and retry when connected.' }
    if (!$_.Exception.Response) { throw 'Cannot verify the public release endpoint. Stop and retry when connected.' }
  }
  if ($existing -and (!$existing.signerSha256 -or $existing.signerSha256 -ne $fingerprint)) { throw 'Existing public signing identity does not match. Stop rather than replacing it.' }
  Set-WordsideSecret 'ANDROID_KEYSTORE_BASE64' ([Convert]::ToBase64String([IO.File]::ReadAllBytes($key)))
  Set-WordsideSecret 'ANDROID_STORE_PASSWORD' $password
  Set-WordsideSecret 'ANDROID_KEY_PASSWORD' $password
  Set-WordsideSecret 'ANDROID_KEY_ALIAS' $alias
  Set-WordsideSecret 'ANDROID_SIGNER_SHA256' $fingerprint
  Write-Host "Signing identity configured. Certificate fingerprint: $fingerprint"
  Write-Host "Back up $key offline, and keep its password separately in your password manager. Never share it in chat."
  $secrets = & $gh.Source secret list --repo $repo --env $gitEnv --json name --jq '.[].name'
  if ($LASTEXITCODE -ne 0) { throw 'Could not check build secrets.' }
  $repoSecrets = & $gh.Source secret list --repo $repo --json name --jq '.[].name'
  if ($LASTEXITCODE -ne 0) { throw 'Could not check repository build secrets.' }
  if ((@($secrets)+@($repoSecrets)) -notcontains 'GOOGLE_SERVICES_JSON_BASE64') { throw 'Existing Android Firebase client configuration is missing. Add GOOGLE_SERVICES_JSON_BASE64 first.' }
  if ($existing) {
     Write-Host 'A public release already exists. Use the workflow manually with a higher version code; no build started.'
  } else {
     & $gh.Source workflow run wordside-android.yml --repo $repo --ref main -f code=3 -f version=1.0.2 -f minimum=1 -f 'notes=Permanent signed installation test' -f publish=false -f announce_from=0
     if ($LASTEXITCODE -ne 0) { throw 'Signing is configured, but dispatch did not succeed. Run the workflow manually.' }
     Write-Host 'Private Android 1.0.2 build started. No public APK or announcement was released.'
  }
}
finally {
  Remove-Item Env:WORDSIDE_LOCAL_SIGNING_PASSWORD -ErrorAction SilentlyContinue
  $password = $null; $secure = $null; $confirmation = $null
}
