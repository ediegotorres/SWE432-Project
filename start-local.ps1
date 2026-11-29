$ErrorActionPreference = 'Stop'
$localPath = Join-Path $PSScriptRoot '.local'
$pgBin = Join-Path $localPath 'pgsql/bin'
if (-not (Test-Path (Join-Path $pgBin 'postgres.exe'))) {
    throw 'Extract the PostgreSQL Windows binaries into .local so .local/pgsql/bin/postgres.exe exists.'
}

function Invoke-Checked([string] $executable, [string[]] $arguments) {
    & $executable @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$(Split-Path -Leaf $executable) exited with code $LASTEXITCODE."
    }
}

$dataPath = Join-Path $localPath 'data'
$passwordPath = Join-Path $localPath 'postgres-password'
$pgControl = Join-Path $pgBin 'pg_ctl.exe'
$php = (Get-Command php -ErrorAction Stop).Source
$phpExt = Join-Path (Split-Path $php) 'ext'
$previousDatabase = $env:DATABASE_URL

if (-not (Test-Path $passwordPath)) {
    if (Test-Path (Join-Path $dataPath 'PG_VERSION')) {
        throw 'The local database exists but its password file is missing.'
    }
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $password = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
    [IO.File]::WriteAllText($passwordPath, $password + [Environment]::NewLine)
}
if (-not (Test-Path (Join-Path $dataPath 'PG_VERSION'))) {
    Invoke-Checked (Join-Path $pgBin 'initdb.exe') @('-D', $dataPath, '-U', 'moviematch',
        '--encoding=UTF8', '--no-locale', '--auth=scram-sha-256', "--pwfile=$passwordPath")
}

$startedDatabase = $false
try {
    & $pgControl status -D $dataPath | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Invoke-Checked $pgControl @('start', '-D', $dataPath, '-l', (Join-Path $localPath 'postgres.log'),
            '-o', '-h 127.0.0.1 -p 55432', '-w')
        $startedDatabase = $true
    }
    $password = (Get-Content -Raw -LiteralPath $passwordPath).Trim()
    $env:DATABASE_URL = "postgresql://moviematch:${password}@127.0.0.1:55432/postgres"
    Invoke-Checked (Join-Path $pgBin 'psql.exe') @($env:DATABASE_URL, '-q', '-1', '-v', 'ON_ERROR_STOP=1',
        '-f', (Join-Path $PSScriptRoot 'schema.sql'), '-f', (Join-Path $PSScriptRoot 'seed.sql'))

    $phpOptions = @()
    & $php --ri pdo_pgsql *> $null
    if ($LASTEXITCODE -ne 0) {
        $phpOptions = @('-d', "extension_dir=$phpExt", '-d', 'extension=pdo_pgsql')
    }
    Write-Host 'MovieMatch is available at http://127.0.0.1:8000. Press Ctrl+C to stop.'
    & $php @phpOptions -S 127.0.0.1:8000 -t (Join-Path $PSScriptRoot 'public')
} finally {
    $env:DATABASE_URL = $previousDatabase
    if ($startedDatabase) {
        & $pgControl stop -D $dataPath -m fast -w
    }
}
