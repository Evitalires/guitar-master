[CmdletBinding()]
param([switch]$InstallDependencies)
$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false
function Run-Git {
    & git @args
    if ($LASTEXITCODE -ne 0) { throw "Git failed: $args" }
}
$root = (& git rev-parse --show-toplevel)
if ($LASTEXITCODE -ne 0) { throw "Run from Guitar Master repository" }
Set-Location $root
$prep = "benchmark/gm01-prep"
$participants = 1..5 | ForEach-Object { "benchmark/gm01-participant-{0:D2}" -f $_ }
$refspecs = @($prep) + $participants | ForEach-Object { "refs/heads/${_}:refs/remotes/origin/${_}" }
Run-Git fetch origin @refspecs
$frozen = (& git rev-parse "origin/$prep").Trim()
if ($LASTEXITCODE -ne 0) { throw "Missing frozen preparation ref" }
$originalPreparation = "9e4f68c854fe538cd545b9f394fe881d3d4cd9ec"
$parent = (& git rev-parse "$originalPreparation^").Trim()
if ($LASTEXITCODE -ne 0 -or $parent -ne "d543554809c68fe08baa14b19dc908e8907716e4") { throw "Unexpected preparation parent" }
Run-Git merge-base --is-ancestor $originalPreparation $frozen
foreach ($branch in $participants) {
    $sha = (& git rev-parse "origin/$branch").Trim()
    if ($LASTEXITCODE -ne 0 -or $sha -ne $frozen) { throw "Participant ref does not match frozen preparation: $branch" }
}
$paths = @()
foreach ($branch in $participants) {
    $name = $branch.Split("/")[-1]
    $path = Join-Path (Split-Path $root -Parent) $name
    if (Test-Path $path) { throw "Existing worktree path; no overwrite: $path" }
    & git show-ref --verify --quiet "refs/heads/$branch"
    if ($LASTEXITCODE -eq 0) { throw "Existing local branch; no overwrite: $branch" }
    $paths += $path
}
for ($i=0; $i -lt $participants.Count; $i++) {
    Run-Git worktree add -b $participants[$i] $paths[$i] $frozen
    if ($InstallDependencies) {
        Push-Location $paths[$i]
        try {
            & bun install --frozen-lockfile
            if ($LASTEXITCODE -ne 0) { throw "Locked dependency installation failed" }
        } finally { Pop-Location }
    }
}
Push-Location $paths[0]
try {
    if (!(Get-Command bun -ErrorAction SilentlyContinue)) { throw "Bun not installed" }
    if (!(Test-Path "node_modules")) { throw "Install existing lockfile dependencies in every worktree before native verification" }
    & bun test tests/engraving-b2.test.ts
    if ($LASTEXITCODE -ne 0) { throw "Baseline B2 suite failed" }
    & bun run verify
    if ($LASTEXITCODE -ne 0) { throw "Baseline native check/full test gate failed" }
    $previousPreference = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        $output = & bun run tests/benchmark/gm01-public.ts 2>&1
        $exitCode = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previousPreference }
    $output | Out-Host
    if ($exitCode -ne 1 -or ($output -join "`n") -notmatch "GM01 public: 1/6 passed") {
        throw "Unexpected public baseline fingerprint; stop before model execution"
    }
} finally { Pop-Location }
Write-Host "Preflight passed. Frozen commit: $frozen"
$paths | ForEach-Object { Write-Host $_ }
