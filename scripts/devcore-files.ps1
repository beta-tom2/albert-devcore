# Enumerate the working tree from Git, including ordinary untracked files.
# Git excludes, read limits and path checks are shared by all source scans.
function Test-DevCoreCandidatePath {
    param([string]$Path)
    return ($Path -notmatch '(?i)(^|[\\/])(\.\.?|\.git|\.ai|\.env(?:\..*)?|\.npmrc|\.netrc|id_rsa|credentials(?:\..*)?|secrets?(?:\..*)?|[^\\/]+\.(?:pem|pfx|p12|key))([\\/]|$)|[\x00-\x1f:]')
}

function Get-DevCoreProjectFiles {
    param([string]$Root,[string[]]$Extensions,[int]$Limit,[long]$MaxBytes,[string]$Excluded)
    if ($Limit -lt 1) { return }
    $encoding = [Console]::OutputEncoding
    try {
        # Git uses UTF-8 for path names with -z. Windows PowerShell may default to an OEM encoding.
        [Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
        $raw = & git --no-optional-locks -c core.fsmonitor=false -C $Root ls-files --cached --others --exclude-standard -z
        if ($LASTEXITCODE -ne 0) { throw 'Unable to list project files with Git.' }
    }
    finally { [Console]::OutputEncoding = $encoding }
    $count = 0
    $folders = @{}
    foreach ($path in @(($raw -join "`n") -split '\x00' | Sort-Object -Unique)) {
        if (-not $path -or "/$path" -match $Excluded -or $Extensions -notcontains [IO.Path]::GetExtension($path)) { continue }
        if (-not (Test-DevCoreCandidatePath $path)) { continue }
        $folder = [IO.Path]::GetDirectoryName($path)
        if ($folder -and -not $folders.ContainsKey($folder)) {
            $safe = $true
            $parent = $Root
            foreach ($part in $folder.Split([IO.Path]::DirectorySeparatorChar)) {
                $parent = Join-Path $parent $part
                $item = Get-Item -LiteralPath $parent -Force -ErrorAction SilentlyContinue
                if (-not $item -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { $safe = $false; break }
            }
            $folders[$folder] = $safe
        }
        if ($folder -and -not $folders[$folder]) { continue }
        $file = Get-Item -LiteralPath (Join-Path $Root $path) -Force -ErrorAction SilentlyContinue
        if (-not $file -or $file.PSIsContainer -or ($file.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
        if ($file.Length -ge $MaxBytes) { continue }
        $file
        $count++
        if ($count -ge $Limit) { break }
    }
}
