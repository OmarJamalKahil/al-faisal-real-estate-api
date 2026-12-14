$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$previousPassword = $env:PLATFORM_ADMIN_PASSWORD
try {
    if (-not (Test-Path -LiteralPath '.env')) {
        $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
        try {
            $lines = foreach ($name in 'POSTGRES_PASSWORD', 'JWT_SECRET') {
                $bytes = New-Object byte[] 32
                $rng.GetBytes($bytes)
                $name + '=' + [BitConverter]::ToString($bytes).Replace('-', '')
            }
            $path = Join-Path $PSScriptRoot '.env'
            $stream = [IO.File]::Open($path, [IO.FileMode]::CreateNew)
            try {
                $data = [Text.Encoding]::ASCII.GetBytes(($lines -join [Environment]::NewLine) + [Environment]::NewLine)
                $stream.Write($data, 0, $data.Length)
            } finally { $stream.Dispose() }
        } finally { $rng.Dispose() }
    }
    docker compose up -d --wait db
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $hasHistory = docker compose exec -T db psql -U al_faisal -d al_faisal -Atqc "SELECT to_regclass('seed_history') IS NOT NULL"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $initialized = 'false'
    if ($hasHistory.Trim() -eq 't') { $initialized = "EXISTS (SELECT 1 FROM seed_history WHERE name='platform-admin-v1')" }
    $ready = docker compose exec -T db psql -U al_faisal -d al_faisal -Atqc "SELECT $initialized"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    if ($ready.Trim() -ne 't') {
        $configuration = docker compose config --format json | ConvertFrom-Json
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
        if (-not $configuration.services.seed.environment.PLATFORM_ADMIN_PASSWORD) {
            $secure = Read-Host 'Initial platform administrator password (12-256 characters)' -AsSecureString
            $env:PLATFORM_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
        }

    }
    docker compose up --build -d
    exit $LASTEXITCODE
} finally {
    $env:PLATFORM_ADMIN_PASSWORD = $previousPassword
    Pop-Location
}
