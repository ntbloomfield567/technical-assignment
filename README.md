# Electrical Technical Assessment Platform

A full-stack, database-backed electrical technician assessment platform with:

- Candidate details, examination, server-controlled timer, answer saving, server-side scoring, and result review
- Separate protected admin login and dashboard
- MySQL production database
- SQLite local test database
- Candidate and admin APIs
- CSV export
- Docker deployment, health checks, automatic restart, and scheduled database backups

The original static `index.html` and `questions.js` files remain in the project root. The current Node server serves the new candidate pages from `public/` and the protected admin pages from `admin/`.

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
