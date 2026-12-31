[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$dir = Join-Path ([IO.Path]::GetTempPath()) ('devcore scope ' + [guid]::NewGuid().ToString('N'))
if ($env:GIT_DIR -or $env:GIT_WORK_TREE -or $env:GIT_INDEX_FILE -or $env:GIT_COMMON_DIR -or $env:GIT_OBJECT_DIRECTORY) {
    throw 'Run this test outside a Git hook without Git directory overrides.'
}
$envBefore = $env:GIT_CONFIG_GLOBAL
$systemBefore = $env:GIT_CONFIG_NOSYSTEM
function Save-Sample([string]$Path, [string]$Body) {
    [IO.File]::WriteAllText((Join-Path $dir $Path),$Body,(New-Object Text.UTF8Encoding($false)))
}
function Read-Report([string]$Path) { return [IO.File]::ReadAllText((Join-Path $dir ".ai\$Path")) }
function Run-Git {
    $out = & git -C $dir @args
    if ($LASTEXITCODE) { throw 'Fixture Git command failed.' }
    return $out
}
$null = New-Item -ItemType Directory -Path $dir
try {
    $env:GIT_CONFIG_GLOBAL = Join-Path $dir '.git\empty-user-config'
    $env:GIT_CONFIG_NOSYSTEM = '1'
    Run-Git init -q --template=
    Save-Sample '.gitignore' 'local-unlisted.js'
    Save-Sample 'invoice.js' 'export function invoiceTotal(a,b) { return a + b; }'
    Save-Sample 'large-invoice.js' ('export const invoiceTotal = 0; //' + ('x' * 11000))
    Save-Sample 'local-unlisted.js' "import x from 'LOCAL_MARKER'; // TODO invoiceTotal"
    Save-Sample 'invoice.test.js' "import { invoiceTotal } from './invoice.js'; console.assert(invoiceTotal(2,3) === 5);"
    Run-Git add .
    Run-Git -c user.name=DevCoreTest -c user.email=fixture@example.invalid commit -qm initial
    $task = 'Check invoiceTotal'
    & "$root\ados.ps1" start -ProjectPath $dir -Task $task -ContextTier large -ContextBudgetBytes 8000 *> $null
    & "$root\scripts\ados-night-audit.ps1" -ProjectPath $dir *> $null
    $errorsFound = @()
    foreach ($report in @('index/hash-index.generated.json','context/elastic-context.generated.json',
        'analytics/knowledge-graph.generated.json','analytics/night-audit.generated.json',
        'context/import-map.generated.md','context/prompt-packet.generated.md')) {
        if ((Read-Report $report) -match 'local-unlisted|LOCAL_MARKER') { $errorsFound += "Ignored file in $report" }
    }
    $elastic = Read-Report 'context/elastic-context.generated.json' | ConvertFrom-Json
    $packet = Read-Report 'context/prompt-packet.generated.md'
    if ($elastic.budgetBytes -ne 8000 -or $elastic.selectedBytes -gt 8000 -or
        $packet -notmatch '(?m)^Budget bytes: 8000\r?$' -or
        $packet -match '(?m)^- large-invoice.js\r?$') { $errorsFound += 'Explicit budget was exceeded or replaced' }
    if ($elastic.selectedFiles.path -notcontains 'invoice.js') { $errorsFound += 'Lost matching source' }
    if ($errorsFound.Count) { throw ($errorsFound -join ', ') }
    if ($elastic.selectedSourceBytes -lt 1 -or $elastic.selectedSourceBytes -gt $elastic.selectedBytes -or
        ($elastic.selectedSourceBytes + $elastic.additionalContextBytes) -ne $elastic.selectedBytes) {
        throw 'Source and metadata should add up to the selected bytes.'
    }
    $idx = Join-Path $root 'scripts\ados-index.ps1'
    & $idx index -ProjectPath $dir *> $null
    $warm = Read-Report 'index/hash-index.generated.json' | ConvertFrom-Json
    if ($warm.stats.reused -lt 3 -or $warm.stats.removed -ne 0) { throw 'Warm index was not reused.' }
    Remove-Item -LiteralPath (Join-Path $dir 'large-invoice.js')
    & $idx index -ProjectPath $dir *> $null
    $next = Read-Report 'index/hash-index.generated.json' | ConvertFrom-Json
    if ($next.stats.removed -ne 1 -or $next.stats.reused -ne ($warm.stats.reused - 1)) { throw 'Wrong removed-file count.' }
    & $idx all -Task $task -ProjectPath $dir -ContextTier large *> $null
    $default = Read-Report 'context/elastic-context.generated.json' | ConvertFrom-Json
    if ($default.budgetBytes -ne 180000) { throw 'Implicit tier limit changed.' }
    Write-Output 'PASS: ignored files, explicit and automatic budgets, source accounting, reuse and deletion.'
}
finally {
    $env:GIT_CONFIG_GLOBAL = $envBefore
    $env:GIT_CONFIG_NOSYSTEM = $systemBefore
    Remove-Item -LiteralPath $dir -Recurse -Force
}
