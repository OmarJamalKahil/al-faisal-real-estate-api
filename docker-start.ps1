$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
$previousPassword = $env:ADMIN_PASSWORD
$previousPhone = $env:OFFICE_WHATSAPP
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
    if ($hasHistory.Trim() -eq 't') { $initialized = "EXISTS (SELECT 1 FROM seed_history WHERE name='initial-office-v1')" }
    $state = docker compose exec -T db psql -U al_faisal -d al_faisal -Atqc "SELECT CASE WHEN $initialized OR EXISTS (SELECT 1 FROM admins) THEN 'ready' WHEN EXISTS (SELECT 1 FROM offices) THEN 'account' ELSE 'office' END"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    if ($state.Trim() -ne 'ready') {
        $configuration = docker compose config --format json | ConvertFrom-Json
        if ($LASTEXITCODE) { exit $LASTEXITCODE }
        if (-not $configuration.services.seed.environment.ADMIN_PASSWORD) {
            $secure = Read-Host 'Initial owner password (12-256 characters)' -AsSecureString
            $env:ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
        }
        if ($state.Trim() -eq 'office' -and -not $configuration.services.seed.environment.OFFICE_WHATSAPP) {
            $env:OFFICE_WHATSAPP = Read-Host 'Office WhatsApp number with country code'
        }
    }
    docker compose up --build -d
    exit $LASTEXITCODE
} finally {
    $env:ADMIN_PASSWORD = $previousPassword
    $env:OFFICE_WHATSAPP = $previousPhone
    Pop-Location
}
