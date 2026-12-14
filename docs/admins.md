# Accounts

Platform administrators and office accounts both sign in via POST /admins/login and read their role from GET /admins/me. Role checks use the current database record on every authenticated request.

The platform administrator is seeded on first startup (and once on upgrade). Set PLATFORM_ADMIN_USERNAME (default platform-admin) and a separate PLATFORM_ADMIN_PASSWORD (12-256 characters). Existing offices and accounts keep their ownership and credentials. Use the /platform page to provision offices by name and phone number. The generated password is returned once; only its salted hash is stored.

The CLI below is optional for adding another office account to an existing office.

In PowerShell 7, provision the owner with a password of 12–256 characters.
Replace 1 with the office ID.

```powershell
$env:ADMIN_PASSWORD = Read-Host -MaskInput 'Admin password'
try { npm run admin:create -- 1 owner }
finally { Remove-Item Env:ADMIN_PASSWORD }
npm run start:dev
```

| Method | Path | JSON body |
|---|---|---|
| POST | /admins/login | username, password |
| GET | /admins/me | — |
| PATCH | /admins/me | username |
| PATCH | /admins/me/password | currentPassword, newPassword |

Use the login response's `access_token` as a Bearer token on the three profile routes.
Changing the password invalidates previously issued tokens.
