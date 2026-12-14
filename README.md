# Electrical Technical Assessment Platform

A full-stack, database-backed electrical technician assessment platform with:

- Candidate details, examination, server-controlled timer, answer saving, server-side scoring, and result review
- Separate protected admin login and dashboard
- MySQL production database
- SQLite local test database
- Candidate and admin APIs
- CSV export
- Docker deployment, health checks, automatic restart, and scheduled database backups

The original static `index.html` and `questions.js` files remain in the project root. The current Node server serves candidate pages and public admin login/assets from `public/`, and protected admin dashboard pages from `admin/`.

## Requirements

- Node.js 20 or newer
- npm
- MySQL 8 for production
- Docker and Docker Compose for the recommended 24x7 deployment

## Local test setup

The local test database uses Node's built-in SQLite support. No external database server is required.

```powershell
npm install
$env:NODE_ENV="test"
$env:DB_DIALECT="sqlite"
$env:SQLITE_PATH="data\assessment.sqlite"
$env:JWT_SECRET="local-test-jwt-secret"
$env:COOKIE_SECRET="local-test-cookie-secret"
npm run db:init
npm run admin:create
npm run dev
```

Open:

- Candidate: `http://localhost:3000/`
- Admin login: `http://localhost:3000/admin/login.html`

The initial admin setup script prompts for a username and password. It never hardcodes credentials.

## Production setup with MySQL

1. Copy `.env.production.example` to `.env.production`.
2. Replace every `replace-with...` value with strong unique secrets.
3. Set `APP_BASE_URL` and `TRUSTED_ORIGINS` to your HTTPS domain.
4. Initialize the database:

```powershell
npm install
npm run db:init
npm run admin:create
```

5. Start the application:

```powershell
npm start
```

For MySQL, `DB_DIALECT=mysql`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` must point to a reachable database.

## Vercel serverless deployment

The Vercel entry point is `api/index.js`. It exports a supported Node.js request handler and lazily initializes the Express application and MySQL pool once per warm function instance.

The repository also contains:

- `vercel.json`: API/admin rewrites and a daily midnight-UTC expired-session cron
- `api/cron/finalize-expired.js`: authenticated cron handler
- `src/runtime.js`: reusable cached database/application initialization

`src/app.js` remains the reusable Express application factory. It is not a Vercel function entry point.

### Vercel project settings

- Framework preset: Other
- Build command: none required
- Output directory: none required
- Install command: `npm install`
- Root directory: repository root
- Node.js runtime: Node.js 22.x or the currently supported Vercel Node.js runtime selected by the project

The `public/` directory is served as Vercel static content. The admin login page and shared admin CSS/JavaScript are under `public/admin/` and are served statically. Only `/admin`, `/admin/index.html`, and `/admin/result.html` are rewritten to `api/index.js`, where the existing admin JWT guard runs; there is no catch-all rewrite for `/admin/*`.

### Vercel environment variables

Configure these names in Vercel Project Settings:

- `NODE_ENV`
- `APP_BASE_URL`
- `TRUSTED_ORIGINS`
- `DB_DIALECT`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `DB_CONNECTION_LIMIT`
- `DB_SSL`
- `DB_SSL_REJECT_UNAUTHORIZED`
- `DB_SSL_CA` (optional)
- `JWT_SECRET`
- `COOKIE_SECRET`
- `ADMIN_COOKIE_NAME`
- `CANDIDATE_COOKIE_NAME`
- `CRON_SECRET`

Use `.env.vercel.example` as a variable-name template only. Never commit actual values.

`DB_DIALECT` must be `mysql` in production. The application rejects production SQLite configuration.

### Production MySQL requirements

- Use a remotely accessible MySQL 8-compatible database.
- The database must accept inbound connections from the Vercel deployment region.
- Enable TLS if the provider requires it.
- Configure database firewall/IP allow rules for Vercel's outbound network. Vercel serverless outbound IPs can be dynamic; a managed database proxy or a provider that supports Vercel/private networking is preferable.
- Create the database and schema before using the website.
- Run the initialization script from a trusted machine or CI runner with production environment variables:

```powershell
npm run db:init
npm run admin:create
```

Do not execute database initialization on every HTTP request.

### Expired exam processing

Vercel serverless functions cannot rely on `setInterval`. The local `npm start` workflow still uses its interval worker for development/Docker.

On Vercel:

- Candidate interaction calls expired-session finalization before loading the current session.
- `/api/candidate/submit` still performs transactional server-side scoring.
- A daily midnight-UTC Vercel Cron invokes `/api/cron/finalize-expired`.
- The cron handler requires `Authorization: Bearer <CRON_SECRET>`.

### Vercel validation and deployment commands

Run locally before deployment:

```powershell
npm install
npm test
npm audit --audit-level=high
node --check server.js
npm run vercel-build
```

After configuring Vercel environment variables and MySQL:

```powershell
npx vercel link
npx vercel --prod
```

These deployment commands are provided for manual approval. They are not executed automatically.

### Vercel runtime logs

In the Vercel dashboard:

1. Open the project.
2. Select the production deployment.
3. Open **Functions** or **Logs**.
4. Filter for `/api/index.js`, `/api/cron/finalize-expired`, or the failing request.
5. For initialization failures, find `Vercel application initialization failed` and provide its timestamp, request ID, category, code, and any reported missing variable names. Do not share secret values, cookies, or authorization headers.

The application returns sanitized `500` responses. Detailed errors are written to server logs without returning database credentials.

## Docker deployment

Docker Compose starts:

- Node application
- MySQL 8.4 database
- Scheduled MySQL backup service

```powershell
Copy-Item .env.production.example .env.production
# Edit .env.production with strong secrets
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production exec app npm run db:init
docker compose --env-file .env.production exec app npm run admin:create
docker compose --env-file .env.production ps
```

The application health endpoint is:

```text
/api/health
```

The compose stack uses persistent MySQL storage and `restart: unless-stopped`. Put the application behind a reverse proxy or managed load balancer for HTTPS.

## Database structure

- `candidates`: name, job role, job experience
- `questions`: existing 30 question texts, options, correct answers, explanations
- `exam_sessions`: server start time, deadline, status, submission time
- `candidate_answers`: selected answer and server-calculated correctness
- `results`: immutable aggregate result, unique by session
- `admin_users`: bcrypt password hash and login metadata

Database schema files:

- `src/db/schema-mysql.sql`
- `src/db/schema-sqlite.sql`

The database initialization script creates the database, tables, indexes, constraints, and seeds the existing questions from `questions.js`.

## Candidate workflow

1. Candidate enters only Name, Job Role, and Job Experience.
2. Server creates candidate and exam session.
3. Server returns questions without correct answers or explanations.
4. Browser uses the server deadline to display the countdown.
5. Candidate answers are saved to the server.
6. Manual or automatic submission invokes server-side scoring.
7. Server transaction stores answers and a unique result.
8. Candidate result page loads the permanent database result.

The browser never calculates the authoritative score.

## Admin workflow

1. Administrator uses `npm run admin:create` for initial setup.
2. Login uses bcrypt password verification and signed HttpOnly JWT cookie.
3. Admin mutations require a CSRF token.
4. Dashboard data comes from database queries.
5. Dashboard polls every 10 seconds.
6. Results support search, filters, sorting, pagination, detail view, and CSV export.

## API summary

Candidate:

- `POST /api/candidate/start`
- `GET /api/candidate/session`
- `POST /api/candidate/answers`
- `POST /api/candidate/submit`
- `GET /api/candidate/result`

Admin:

- `GET /api/admin/csrf`
- `POST /api/admin/login`
- `POST /api/admin/logout`
- `GET /api/admin/me`
- `GET /api/admin/dashboard`
- `GET /api/admin/results`
- `GET /api/admin/results/:sessionId`
- `GET /api/admin/export.csv`

Health:

- `GET /api/health`

## Tests

```powershell
npm test
```

The tests use SQLite and cover:

- Existing question integrity
- Candidate validation
- Candidate start, answer saving, server-side scoring, result storage, and duplicate submission
- Admin authentication and database-backed dashboard
- Protected admin UI redirect
- Static candidate/admin page delivery
- Expired session finalization on candidate interaction
- Vercel handler caching and sanitized errors
- Vercel cron authorization
- Vercel routing configuration

## Backups

Docker Compose runs a scheduled backup container. Manual Windows backup and restore scripts are available:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup-mysql.ps1
powershell -ExecutionPolicy Bypass -File scripts\restore-mysql.ps1 -InputFile backups\assessment-YYYYMMDD-HHMMSS.sql
```

Keep database credentials in `.env.production`, never commit them, and test restore procedures regularly.

## Security notes

- Do not commit `.env`, `.env.production`, or credential files.
- Rotate any credentials that were previously exposed.
- Use HTTPS in production.
- Restrict database access to the application network.
- Replace default/example secrets before deployment.
- Use a managed database or a private network when available.
- The candidate answer key remains in the original `questions.js` for question seeding, but the candidate API does not return it before submission.
