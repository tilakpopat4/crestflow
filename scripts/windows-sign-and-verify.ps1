<#
.SYNOPSIS
  Verifies Windows Authenticode signatures on every packaged binary and the installer,
  verifies latest.yml sha512 matches Crestflow-Setup-x64.exe, and writes .sha256 checksum.
#>
[CmdletBinding()]
param(
  [string]$ReleaseDir = "release",
  [switch]$SkipSignatureVerify
)

$ErrorActionPreference = "Stop"

$unpackedDir = Join-Path $ReleaseDir "win-unpacked"
$installerPath = Join-Path $ReleaseDir "Crestflow-Setup-x64.exe"
$latestYmlPath = Join-Path $ReleaseDir "latest.yml"

if (-not (Test-Path $unpackedDir)) { throw "Missing unpacked directory: $unpackedDir" }
if (-not (Test-Path $installerPath)) { throw "Missing installer: $installerPath" }
if (-not (Test-Path $latestYmlPath)) { throw "Missing update manifest: $latestYmlPath" }

if (-not $SkipSignatureVerify) {
  function Resolve-SignTool {
    if ($env:SIGNTOOL_PATH -and (Test-Path $env:SIGNTOOL_PATH)) {
      return $env:SIGNTOOL_PATH
    }
    $kitRoot = "C:\Program Files (x86)\Windows Kits\10\bin"
    if (Test-Path $kitRoot) {
      $found = Get-ChildItem -Path $kitRoot -Recurse -Filter "signtool.exe" -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match "\\x64\\signtool\.exe$" } |
        Sort-Object FullName -Descending |
        Select-Object -First 1
      if ($found) { return $found.FullName }
    }
    throw "signtool.exe not found. Install Windows 10/11 SDK or set SIGNTOOL_PATH."
  }

  $signtool = Resolve-SignTool
  Write-Host "[verify] Using signtool: $signtool"

  $targets = @()
  $targets += Get-ChildItem -Path $unpackedDir -Recurse -File | Where-Object { $_.Extension -in @(".exe", ".dll", ".node") }
  $targets += Get-Item $installerPath

  Write-Host "[verify] Verifying $($targets.Count) binary files with signtool verify /pa /v..."
  foreach ($file in $targets) {
    & $signtool verify /pa /v $file.FullName
    if ($LASTEXITCODE -ne 0) {
      throw "Signature verification FAILED for: $($file.FullName)"
    }
  }
} else {
  Write-Host "[verify] SkipSignatureVerify set (dry-run without certificate): skipping signtool verify."
}

# Verify latest.yml sha512 matches the final signed Crestflow-Setup-x64.exe
$actualBytes = [System.IO.File]::ReadAllBytes((Resolve-Path $installerPath))
$sha512 = [System.Security.Cryptography.SHA512]::Create()
try {
  $actualSha512Base64 = [Convert]::ToBase64String($sha512.ComputeHash($actualBytes))
} finally {
  $sha512.Dispose()
}

$ymlContent = Get-Content -Path $latestYmlPath -Raw
if ($ymlContent -notmatch "sha512:\s*['""]?([A-Za-z0-9+/=]+)['""]?") {
  throw "Could not find sha512 field in $latestYmlPath"
}
$ymlSha512 = $Matches[1].Trim()
if ($ymlSha512 -ne $actualSha512Base64) {
  throw "latest.yml sha512 mismatch! latest.yml=$ymlSha512 actual=$actualSha512Base64"
}
Write-Host "[verify] latest.yml sha512 matches final signed Crestflow-Setup-x64.exe."

# Generate SHA-256 checksum file
$sha256Hash = (Get-FileHash -Path $installerPath -Algorithm SHA256).Hash.ToLowerInvariant()
$checksumPath = "$installerPath.sha256"
"$sha256Hash  Crestflow-Setup-x64.exe" | Out-File -FilePath $checksumPath -Encoding ascii -NoNewline
Write-Host "[verify] Generated checksum: $checksumPath ($sha256Hash)"
