# Run the real packet builder against a disposable, offline example.
[CmdletBinding()]
param([switch]$PassThru)

$ErrorActionPreference = 'Stop'
$devcore = Join-Path $PSScriptRoot '..\devcore.ps1'
$null = Get-Command git -CommandType Application -ErrorAction Stop
# Never let a caller's Git worktree or index redirect the temporary repository.
foreach ($key in @('GIT_DIR','GIT_WORK_TREE','GIT_COMMON_DIR','GIT_INDEX_FILE',
                   'GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES','GIT_CONFIG_COUNT',
                   'GIT_CONFIG_PARAMETERS','GIT_NAMESPACE')) {
    if ([Environment]::GetEnvironmentVariable($key)) { throw "Run the demo outside a Git hook, with $key unset." }
}

$fixture = Join-Path ([IO.Path]::GetTempPath()) ('devcore demo ' + [guid]::NewGuid().ToString('N'))
$utf8 = New-Object Text.UTF8Encoding($false)
$originalGlobal = $env:GIT_CONFIG_GLOBAL
$originalSystem = $env:GIT_CONFIG_NOSYSTEM
$example = [ordered]@{
    'src/pricing.js'        = 'export const InvoiceTotal = (items) => items.reduce((a, b) => a + b, 0);'
    'src/pricing-copy.js'   = 'export const InvoiceTotal = (items) => items.reduce((a, b) => a + b, 0);'
    'tests/pricing.test.js' = 'import { InvoiceTotal } from "../src/pricing.js"; console.assert(InvoiceTotal([2,3]) === 5);'
    'src/colors.js'         = 'export const accent = "blue";'
}
function Invoke-DemoGit {
    $result = & git -C $fixture @args
    if ($LASTEXITCODE -ne 0) { throw "Git could not prepare the demo ($LASTEXITCODE)." }
    return $result
}

$null = New-Item -ItemType Directory -Path $fixture
try {
    $env:GIT_CONFIG_NOSYSTEM = '1'
    $env:GIT_CONFIG_GLOBAL = Join-Path $fixture '.git\empty-user-config'
    Invoke-DemoGit init --quiet --template=
    foreach ($dir in 'src','tests') { $null = New-Item -ItemType Directory -Path (Join-Path $fixture $dir) }
    foreach ($name in $example.Keys) {
        [IO.File]::WriteAllText((Join-Path $fixture $name), $example[$name], $utf8)
    }
    [IO.File]::WriteAllText((Join-Path $fixture '.gitignore'), 'local-notes.txt', $utf8)
    [IO.File]::WriteAllText((Join-Path $fixture 'local-notes.txt'), 'invoicetotal demo only', $utf8)
    Invoke-DemoGit add -- .gitignore src tests
    Invoke-DemoGit -c user.name=DevCoreDemo -c user.email=demo@example.invalid commit --quiet -m fixture

    $null = & $devcore packet -ProjectPath $fixture -Task 'Check InvoiceTotal' -ContextBudgetBytes 8000 6>$null
    $packet = [IO.File]::ReadAllText((Join-Path $fixture '.ai\context\prompt-packet.generated.md'))
    $selectedBlock = (($packet -split '## Selected files',2)[1] -split '## Skipped duplicate files',2)[0]
    $files = @($selectedBlock -split '\r?\n' | Where-Object { $_ -like '- *' } |
        ForEach-Object { $_.Substring(2).Replace('\','/') })
    $picked = @($files | Where-Object { $example.Contains($_) })
    $duplicateBytes = [long]([regex]::Match($packet,'Duplicate bytes avoided: (\d+)').Groups[1].Value)
    $reasons = @()
    if (@($picked -match '^src/pricing(-copy)?\.js$').Count -ne 1) { $reasons += 'expected one pricing source' }
    if ($picked -notcontains 'tests/pricing.test.js') { $reasons += 'missing focused test' }
    if ($picked -contains 'src/colors.js') { $reasons += 'included unrelated source' }
    if ($files -contains 'local-notes.txt') { $reasons += 'included ignored notes' }
    if ($duplicateBytes -ne $utf8.GetByteCount($example['src/pricing.js'])) { $reasons += 'wrong duplicate byte count' }
    if (Invoke-DemoGit status --porcelain) { $reasons += 'example worktree changed' }
    if ($reasons.Count) { throw ('Demo failed: ' + ($reasons -join ', ')) }

    $report = [pscustomobject]@{
        Task = 'Check InvoiceTotal'
        ExampleFiles = $example.Count
        SelectedExamples = $picked
        DuplicateBytesAvoided = $duplicateBytes
        IgnoredNotesSelected = ($files -contains 'local-notes.txt')
    }
}
finally {
    $env:GIT_CONFIG_GLOBAL = $originalGlobal
    $env:GIT_CONFIG_NOSYSTEM = $originalSystem
    Remove-Item -LiteralPath $fixture -Recurse -Force
}
if ($PassThru) { return $report }
Write-Output ("Task: {0}" -f $report.Task)
Write-Output ("Selected {0} of {1} example files (generated maps counted separately):" -f $picked.Count,$example.Count)
foreach ($file in $picked) { Write-Output "  $file" }
Write-Output "Identical copy skipped: $duplicateBytes bytes. Unrelated code and ignored notes excluded."
Write-Output 'The temporary repository was removed. No model or API was used.'
