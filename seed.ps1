param([switch]$Local)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (-not $env:OFFICE_WHATSAPP) { $env:OFFICE_WHATSAPP = Read-Host 'Office WhatsApp number with country code' }
    if (-not $env:ADMIN_PASSWORD) {
        $secure = Read-Host 'Initial owner password (12-256 characters)' -AsSecureString
        $env:ADMIN_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
    }
    if ($Local) { npm run seed }
    else { docker compose exec -T -e ADMIN_PASSWORD -e OFFICE_WHATSAPP -e SEED_USERNAME -e OFFICE_NAME -e SEED_OFFICE_ID api node dist/seed.js }
    exit $LASTEXITCODE
} finally {
    Remove-Item Env:ADMIN_PASSWORD -ErrorAction SilentlyContinue
    Pop-Location
}
