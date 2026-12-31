[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$check = Join-Path $PSScriptRoot '..\scripts\devcore-check.ps1'
$fixture = Join-Path ([IO.Path]::GetTempPath()) ('devcore check ' + [guid]::NewGuid().ToString('N'))
$git = Get-Command git -CommandType Application | Select-Object -First 1
if ($env:GIT_DIR -or $env:GIT_WORK_TREE -or $env:GIT_COMMON_DIR -or $env:GIT_OBJECT_DIRECTORY -or $env:GIT_INDEX_FILE) {
    throw 'Run this test outside a Git hook with no repository overrides.'
}

function Read-Check([string]$Path) {
    $text = & $check -ProjectPath $Path -Json
    if ($text -match [regex]::Escape($fixture) -or $text -match 'private-marker') {
        throw 'Diagnostic included a private project identifier.'
    }
    return ($text | ConvertFrom-Json)
}
function Get-FixtureSnapshot {
    foreach ($item in (Get-ChildItem -LiteralPath $fixture -Force -Recurse | Sort-Object FullName)) {
        $digest = if ($item.PSIsContainer) { 'dir' } else { (Get-FileHash -LiteralPath $item.FullName).Hash }
        "$($item.FullName) $digest"
    }
}

$null = New-Item -ItemType Directory -Path $fixture
try {
    $missing = Join-Path $fixture 'missing'
    if ((Read-Check $missing).ready -or (Test-Path -LiteralPath $missing)) { throw 'Missing path should stay absent.' }
    if ((Read-Check $fixture).ready) { throw 'A regular directory passed as a repository.' }

    & $git.Source -C $fixture init --quiet --template=
    if ($LASTEXITCODE) { throw 'Could not create temporary repository.' }
    $nested = Join-Path $fixture 'private-marker [1]'
    $null = New-Item -ItemType Directory -Path $nested
    [IO.File]::WriteAllText((Join-Path $fixture 'devcore.ps1'), 'throw "Target code executed"')
    $before = @(Get-FixtureSnapshot)
    $valid = Read-Check $fixture
    if ($env:OS -eq 'Windows_NT' -and -not $valid.ready) { throw "Unexpected failure: $($valid.nextStep)" }
    if (-not $valid.nextStep -or @($valid.checks).Count -lt 3) { throw 'Incomplete report.' }
    if ((Read-Check $nested).ready) { throw 'A nested folder should request the repository root.' }
    Push-Location -LiteralPath $fixture
    try {
        $current = & $check -Json | ConvertFrom-Json
        if ($current.ready -ne $valid.ready) { throw 'Default directory check disagrees with explicit path.' }
        $info = & $check | Out-String
        if ($info -notmatch 'DevCore' -or $info -match [regex]::Escape($fixture)) { throw 'Unexpected console report.' }
    }
    finally { Pop-Location }
    if (Compare-Object $before @(Get-FixtureSnapshot)) { throw 'The check changed the fixture.' }
    Write-Output 'DevCore check passed: missing, non-Git, new repository, nested path, default directory, privacy and immutability.'
}
finally { Remove-Item -LiteralPath $fixture -Force -Recurse }
