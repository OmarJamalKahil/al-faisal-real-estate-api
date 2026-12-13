# Admin accounts

Install dependencies with `npm install`. Set `DATABASE_URL` to the PostgreSQL
connection string and `JWT_SECRET` to a random secret of at least 32 bytes in
the server environment.

Apply the initial schema once with `psql "$env:DATABASE_URL" -v ON_ERROR_STOP=1 -f database/001_admins.sql` in PowerShell.
Create the office with its real name and WhatsApp number, then use its returned ID.

```sql
INSERT INTO offices (name, whatsapp_number)
VALUES ('Al Faisal', '<office WhatsApp number>') RETURNING id;
```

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
