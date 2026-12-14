# Docker on Windows

Start Docker Desktop (Linux containers), then run from the project root:

    powershell -ExecutionPolicy Bypass -File .\docker-start.ps1
    docker compose ps

The script generates .env once. Keep it for subsequent runs. Open http://localhost:3000/platform.
Access PostgreSQL with docker compose exec db psql -U al_faisal -d al_faisal.
For pgAdmin use localhost:5433, database and user al_faisal, and POSTGRES_PASSWORD from .env.
On a fresh database the startup script prompts for the platform administrator password when it is not configured. Compose applies the catalog migration, checks the persistent seed_history marker, and runs the seed only when needed. The API waits for successful initialization. A failed initialization is retried on the next start. Existing accounts keep their passwords.

Use docker compose down to stop, docker compose up -d to resume and docker compose up -d --build after editing code.

## Catalog API

Interactive Swagger UI: http://localhost:3000/swagger. Download the OpenAPI contract at /swagger.json or use docs/swagger.json. Run npm run swagger:generate after changing a route.

Compose applies database/002_catalog.sql and database/003_platform.sql to fresh and existing project databases. For local execution without Compose, apply 001_admins.sql once to an empty database, then 002_catalog.sql and 003_platform.sql before starting the API.

For image uploads, create a public Supabase Storage bucket named property-images. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the API server (or in the Compose .env); override SUPABASE_BUCKET if needed. Keep the service key private. Send one multipart file per request; repeat to upload more images. The API accepts JPEG, PNG and WebP up to 8 MiB each. Removing a listing queues its storage files for deletion; the server retries pending deletions.

To run the integration checks, build the project, set TEST_DATABASE_URL to a disposable PostgreSQL database on which the test user can create schemas, and run node test/catalog.integration.cjs. The test creates and removes its own schema and uses a local storage API test double.
