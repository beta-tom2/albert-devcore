<#
.SYNOPSIS
Check prerequisites for previewing DevCore on a standard local Git checkout.
.DESCRIPTION
Checks a repository root without changing it or invoking its scripts.
Use -Json and inspect ready before attempting an adoption dry run.
A successful result does not verify ownership or authorize installation.
#>
[CmdletBinding()]
param([string]$ProjectPath = '.', [switch]$Json)

$ErrorActionPreference = 'Stop'
$checks = New-Object Collections.Generic.List[object]
function Add-Check([string]$Name, [string]$Status, [string]$Message) {
    $checks.Add([pscustomobject]@{ name = $Name; status = $Status; message = $Message })
}

function Test-DevCoreCheckout {
    # Never resolve a supplied UNC path or probe a mapped network drive.
    if ([string]::IsNullOrWhiteSpace($ProjectPath) -or $ProjectPath -match '^[\\/]{2}|::') {
        Add-Check 'project' 'FAIL' 'Provide a local filesystem path to the Git root.'
        return
    }
    try {
        $path = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ProjectPath)
        if ($path -notmatch '^[A-Za-z]:[\\/]' -or [IO.DriveInfo]::new($path.Substring(0,3)).DriveType -eq 'Network') {
            Add-Check 'project' 'FAIL' 'Use a local drive for this check.'
            return
        }
        $folder = Get-Item -LiteralPath $path -Force
        if (-not $folder.PSIsContainer -or ($folder.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            Add-Check 'project' 'FAIL' 'Choose the real project directory, not a file or link.'
            return
        }
        $dotGit = Get-Item -LiteralPath (Join-Path $path '.git') -Force -ErrorAction SilentlyContinue
        if (-not $dotGit -or -not $dotGit.PSIsContainer -or ($dotGit.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            Add-Check 'project' 'FAIL' 'Select the primary checkout root containing a local .git directory.'
            return
        }
        if ($env:GIT_DIR -or $env:GIT_WORK_TREE -or $env:GIT_COMMON_DIR -or $env:GIT_INDEX_FILE -or $env:GIT_OBJECT_DIRECTORY) {
            Add-Check 'project' 'FAIL' 'Retry in a shell without Git repository overrides.'
            return
        }
        # Inspect repository metadata only. Never run status, filters, hooks or providers.
        $ErrorActionPreference = 'Continue'
        $result = (& $git.Source --no-optional-locks -c core.fsmonitor=false -C $path rev-parse --is-inside-work-tree --show-cdup 2>$null | Out-String).Trim()
        if ($LASTEXITCODE -ne 0 -or $result -ne 'true') {
            Add-Check 'project' 'FAIL' 'Check that Git recognizes this directory as a local working tree root.'
            return
        }
        Add-Check 'project' 'PASS' 'Local Git checkout detected. A first commit is optional.'
    }
    catch {
        Add-Check 'project' 'FAIL' 'Check the local directory and your read access.'
    }
}

$windows = [Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT
$supported = $windows -and $PSVersionTable.PSVersion -ge [version]'5.1'
if ($supported) { Add-Check 'shell' 'PASS' "PowerShell $($PSVersionTable.PSVersion) on Windows." }
else { Add-Check 'shell' 'FAIL' 'Run the check in Windows PowerShell 5.1 or later on Windows.' }

$git = Get-Command git -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
if ($git) { Add-Check 'git' 'PASS' 'Git is available on PATH.' }
else { Add-Check 'git' 'FAIL' 'Install Git for Windows and reopen PowerShell.' }
if ($env:ADOS_DISABLE_RG -or -not (Get-Command rg -CommandType Application -ErrorAction SilentlyContinue)) {
    Add-Check 'search' 'INFO' 'PowerShell search available. Ripgrep is optional.'
}
else { Add-Check 'search' 'PASS' 'Ripgrep is available.' }
if ($supported -and $git) { Test-DevCoreCheckout }
else { Add-Check 'project' 'SKIP' 'Resolve the prerequisites before checking the project.' }

$failed = @($checks | Where-Object { $_.status -eq 'FAIL' })
$next = if ($failed.Count) { $failed[0].message } else {
    'For a trusted project, preview adoption from the DevCore directory with .\devcore.ps1 adopt -ProjectPath "<project-root>" -DryRun'
}
$report = [pscustomobject]@{ schemaVersion = 1; ready = ($failed.Count -eq 0); checks = $checks.ToArray(); nextStep = $next }
if ($Json) { $report | ConvertTo-Json -Depth 4; return }
Write-Output 'DevCore prerequisites'
foreach ($row in $checks) { Write-Output ('[{0}] {1} - {2}' -f $row.status,$row.name,$row.message) }
Write-Output "Next step - $next"
