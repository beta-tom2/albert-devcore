[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
function Read-ProjectFile([string]$Path) {
    return [IO.File]::ReadAllText((Join-Path $root $Path))
}
$contract = Read-ProjectFile 'skills/contract.json' | ConvertFrom-Json
$readme = Read-ProjectFile 'README.md'
$spec = Read-ProjectFile 'docs/SKILL_BEHAVIOR_CONTRACT.md'
$version = $contract.contractVersion
if (-not $readme.Contains("[behavior contract $version]") -or
    -not $spec.Contains("contractVersion: $version") -or
    -not $spec.Contains($contract.baselineSourceCommit)) {
    throw 'README or skill documentation has drifted from skills/contract.json.'
}
foreach ($rule in $contract.invariants) {
    if (-not $spec.Contains(('| ' + [char]96 + $rule.id + [char]96 + ' |'))) {
        throw "Missing documented invariant: $($rule.id)"
    }
}
foreach ($name in $contract.coreSkills) {
    $meta = Read-ProjectFile "skills/$name/references/lineage.json" | ConvertFrom-Json
    if ($meta.skillName -ne $name -or $meta.contractVersion -ne $version -or
        $meta.baselineSourceCommit -ne $contract.baselineSourceCommit) {
        throw "Skill metadata differs from the shared contract: $name"
    }
}
Write-Output "Documentation OK: $version, $($contract.coreSkills.Count) skills, $($contract.invariants.Count) invariants."

$previousBackend = $env:ADOS_DISABLE_RG
$before = (Get-Location).Path
$globalConfig = $env:GIT_CONFIG_GLOBAL
$systemConfig = $env:GIT_CONFIG_NOSYSTEM
try {
    $backends = @('PowerShell')
    if (Get-Command rg -CommandType Application -ErrorAction SilentlyContinue) { $backends += 'ripgrep' }
    foreach ($backend in $backends) {
        if ($backend -eq 'PowerShell') { $env:ADOS_DISABLE_RG = '1' } else { $env:ADOS_DISABLE_RG = $null }
        $report = & (Join-Path $root 'scripts/devcore-demo.ps1') -PassThru
        if ($report.SelectedExamples.Count -ne 2 -or $report.DuplicateBytesAvoided -le 0 -or
            $report.IgnoredNotesSelected -or $report.ExampleFiles -ne 4) {
            throw "Unexpected demo output using $backend"
        }
        if ($before -ne (Get-Location).Path -or $globalConfig -ne $env:GIT_CONFIG_GLOBAL -or
            $systemConfig -ne $env:GIT_CONFIG_NOSYSTEM) {
            throw "The $backend demo changed caller state."
        }
        Write-Output "Demo OK ($backend): $($report.SelectedExamples -join ', '), duplicate bytes $($report.DuplicateBytesAvoided)."
    }
}
finally { $env:ADOS_DISABLE_RG = $previousBackend }
