param([switch]$Local)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (-not $env:PLATFORM_ADMIN_PASSWORD) {
        $secure = Read-Host 'Platform administrator password (12-256 characters)' -AsSecureString
        $env:PLATFORM_ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
    }
    if ($Local) { npm run seed }
    else { docker compose exec -T -e PLATFORM_ADMIN_PASSWORD -e PLATFORM_ADMIN_USERNAME api node dist/seed.js }
    exit $LASTEXITCODE
} finally {
    Remove-Item Env:PLATFORM_ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Pop-Location
}
