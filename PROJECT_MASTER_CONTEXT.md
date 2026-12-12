# PROJECT_MASTER_CONTEXT.md

## Document status

- Last updated: 2026-12-12
- Scope: complete current workspace
- Project repository status: not a Git repository
- Existing project files modified: `README.md` and `PROJECT_MASTER_CONTEXT.md`
- Original question source preserved: `questions.js`
- Original static page preserved: root `index.html`
- Source code modifications: full platform added
- Dependency installation performed: yes, through `npm install`
- Destructive commands performed: none
- Secret values reproduced: none

This document describes verified current behavior. Items not proven by current source or test execution are marked Unknown or Not verified.

---

# 1. Executive Summary

The project has evolved from a static browser-only quiz into a Node.js/Express assessment platform.

The current system provides:

- Candidate registration with exactly Name, Job Role, and Job Experience
- 30 existing electrical MCQ questions
- Server-created exam session with a 25-minute deadline
- Server deadline validation
- Answer saving
- Server-side scoring
- Persistent result storage
- Candidate result page
- Separate protected admin login
- Database-backed admin dashboard
- Candidate result table, filtering, sorting, pagination, detail view, and CSV export
- MySQL production schema
- SQLite local test schema
- Docker Compose deployment package
- Scheduled database backup service
- Health endpoint

The original question content and answer values remain in `questions.js`. The server loads that file for database seeding but does not expose correct answers to candidates before submission.

The current test suite passes 6 tests. MySQL integration was not executed because the current environment has no MySQL CLI/server. Docker Compose syntax was validated, but the Docker daemon was unavailable for container execution.

## Current scores

| Dimension | Score / 100 | Basis |
|---|---:|---|
| Overall project health | 78 | Full candidate/admin workflows exist and tests pass |
| Production readiness | 72 | Production packaging exists, but external HTTPS/MySQL/backup operation remains unverified |
| Security | 75 | Strong application controls exist; exposed `.env` credential artifact remains |
| Scalability | 65 | Stateless app and MySQL are scalable, but load testing and managed infrastructure are absent |

## Five biggest risks

1. **CRITICAL:** Existing `.env` contains AWS-style credentials. Treat them as compromised and rotate/remove them.
2. **HIGH:** Production MySQL and Docker containers have not been executed in this environment.
3. **HIGH:** HTTPS, reverse proxy, domain, certificate, and managed database configuration are external and unverified.
4. **MEDIUM:** Scheduled backup container is configured but restore has not been tested.
5. **MEDIUM:** Browser-level end-to-end testing is not present; tests currently exercise APIs and server rendering paths.

## Five most important next tasks

1. Revoke/rotate the credentials in the existing `.env`, remove it from repository history/public locations, and add secret scanning.
2. Run MySQL initialization and full workflow tests against a real MySQL server.
3. Configure HTTPS and a production reverse proxy/load balancer.
4. Test database backup and restore in a disposable environment.
5. Add browser end-to-end tests for registration, timer, submission, admin login, dashboard, and exports.

---

# 2. Actual Project Purpose

The project is an online electrical technician assessment platform for National Technology Bloomfield Enterprises.

## Candidate purpose

Candidates:

1. Enter Name, Job Role, and Job Experience.
2. Start a 25-minute examination.
3. Answer 30 electrical technical MCQs.
4. Have answers saved to the server.
5. Submit manually or automatically at the deadline.
6. View a permanent server-calculated result and answer review.

## Admin purpose

Administrators:

1. Sign in securely.
2. View database-backed totals and charts.
3. Search/filter/sort/paginate candidate records.
4. View individual candidate results and question-wise answers.
5. Export CSV.

## Intended users

- Candidates taking the assessment
- Hiring staff reviewing results
- Administrators managing assessment records
- Developers/operators deploying and maintaining the platform

---

# 3. Technology Stack

| Component | Technology | Version | Purpose | Status |
|---|---|---|---|---|
| Runtime | Node.js | Current environment v26.14.0; package requires >=20 | Server runtime | Verified |
| Package manager | npm | Current environment 11.21.3 | Dependency management | Verified |
| Backend framework | Express | package.json ^5.3.0 | HTTP APIs and static serving | Functional |
| Production database | MySQL | 8.4 container target | Persistent data | Configured, not execution-tested |
| Local test database | Node built-in SQLite | `node:sqlite` | Automated local tests | Functional |
| Database driver | mysql2 | ^3.26.6 | MySQL connection/pool | Installed |
| Authentication | JWT in signed HttpOnly cookie | jsonwebtoken ^9.0.3 | Admin/candidate session authorization | Functional |
| Password hashing | bcryptjs | ^3.0.3 | Admin password hashing | Functional |
| Security headers | Helmet | ^9.0.0 | CSP and HTTP security headers | Functional |
| Rate limiting | express-rate-limit | ^8.7.6 | API abuse protection | Functional |
| Input validation | Custom validation plus express-validator | express-validator ^7.3.2 | Candidate/admin input validation | Functional |
| Cookies | cookie-parser | ^1.4.7 | Signed cookie parsing | Functional |
| Environment | dotenv | ^18.0.10 | Environment loading | Functional |
| Test framework | node:test | Built in | Unit/integration tests | Functional |
| HTTP test client | supertest | ^7.3.2 | API integration tests | Functional |
| Frontend | HTML5, CSS3, plain JavaScript | Browser-dependent | Candidate/admin interfaces | Functional |
| Charts | Canvas API | Browser-dependent | Dashboard charts | Functional |
| Containers | Docker/Docker Compose | Docker CLI v29.7.2 | Production deployment | Compose syntax validated |
| Process management | PM2 config | Optional | Alternative automatic restart | Configured |
| Backup | mysql-cron-backup container | External image | Scheduled MySQL backup | Configured, not execution-tested |

No third-party frontend framework or CDN dependency is used.

---

# 4. Folder and File Structure

## Existing files preserved

| Path | Purpose |
|---|---|
| `index.html` | Original static candidate assessment page |
| `questions.js` | Original 30 question/answer source |
| `README.md` | Current platform setup/deployment documentation |
| `.env` | Existing AWS-style credential artifact; not modified |
| `PROJECT_MASTER_CONTEXT.md` | Current project context |

## New application structure

| Path | Purpose |
|---|---|
| `server.js` | Application entry point and expired-session worker |
| `src/app.js` | Express app, security headers, static serving, route mounting |
| `src/config.js` | Environment configuration |
| `src/db/index.js` | MySQL/SQLite database abstraction |
| `src/db/schema-mysql.sql` | MySQL schema |
| `src/db/schema-sqlite.sql` | SQLite test schema |
| `src/db/seed.js` | Existing question seeding |
| `src/services/exam.js` | Candidate session, answer, scoring, result logic |
| `src/services/admin.js` | Dashboard and result queries |
| `src/routes/candidate.js` | Candidate APIs |
| `src/routes/admin.js` | Admin APIs |
| `src/middleware/candidate-auth.js` | Candidate JWT cookie auth |
| `src/middleware/admin-auth.js` | Admin JWT/CSRF/UI guard |
| `src/lib/questions.js` | Loads existing `questions.js` safely |
| `src/lib/validation.js` | Candidate/answer validation |
| `src/lib/time.js` | Database date conversion |
| `src/lib/csv.js` | CSV escaping/export |
| `src/lib/logger.js` | JSON logging |
| `public/` | Candidate registration, exam, and result pages |
| `admin/` | Protected admin login, dashboard, and result pages |
| `scripts/init-db.js` | Database initialization and question seeding |
| `scripts/create-admin.js` | Secure initial admin setup |
| `scripts/backup-mysql.ps1` | Manual MySQL backup |
| `scripts/restore-mysql.ps1` | Manual MySQL restore |
| `tests/` | Unit and integration tests |
| `Dockerfile` | Production container |
| `docker-compose.yml` | App, MySQL, and backup stack |
| `ecosystem.config.cjs` | Optional PM2 process management |
| `.env.example` | Local environment template |
| `.env.production.example` | Production environment template |
| `.gitignore` | Secret and generated-file exclusions |
| `.dockerignore` | Docker build exclusions |

---

# 5. Architecture

```mermaid
flowchart LR
    Candidate[Candidate Browser] --> Public[public/ Candidate UI]
    Admin[Admin Browser] --> AdminUI[admin/ Admin UI]

    Public --> CandidateAPI[/api/candidate/*]
    AdminUI --> AdminAPI[/api/admin/*]

    CandidateAPI --> Express[Express Server]
    AdminAPI --> Express
    Express --> ExamService[Exam Service]
    Express --> AdminService[Admin Service]
    Express --> Auth[JWT + Signed Cookies + CSRF]

    ExamService --> DB[(MySQL Production / SQLite Tests)]
    AdminService --> DB

    DB --> Candidates[candidates]
    DB --> Questions[questions]
    DB --> Sessions[exam_sessions]
    DB --> Answers[candidate_answers]
    DB --> Results[results]
    DB --> AdminUsers[admin_users]

    Questions --> Seed[questions.js source]
    Express --> Health[/api/health]
    Docker[Docker Compose] --> Express
    Docker --> DB
    Docker --> Backup[Scheduled Backup]
```

## Beginner-friendly explanation

The application is like a secure test center:

- The candidate website collects details and displays questions.
- The Express server acts as the test center manager.
- The database is the permanent record cabinet.
- The server, not the browser, decides the deadline and score.
- The admin website is a separate protected viewing area.
- The server checks the admin's signed login cookie and CSRF token before allowing changes.

## Request flow

### Candidate

1. Candidate submits details.
2. Server inserts candidate and exam session.
3. Server sets a signed HttpOnly candidate JWT cookie.
4. Server returns 30 questions without answer keys.
5. Browser displays deadline and questions.
6. Browser saves selections to the server.
7. Browser submits answers.
8. Server validates deadline and transactionally stores result.
9. Result page retrieves permanent result.

### Admin

1. Admin visits `/admin/login.html`.
2. Page fetches CSRF token.
3. Login API verifies username/password hash.
4. Server sets signed HttpOnly admin JWT cookie.
5. Protected UI route verifies JWT and database account.
6. Dashboard APIs verify JWT and return database-backed data.

---

# 6. Database

## Engines

- Production: MySQL 8.4
- Automated tests/local development: SQLite through `node:sqlite`

## Tables

### candidates

- `id` primary key
- `name`
- `job_role`
- `job_experience`
- `created_at`

### questions

- `id` primary key
- `question_text` unique
- `option_a`
- `option_b`
- `option_c`
- `option_d`
- `correct_answer`
- `explanation`
- `created_at`

### exam_sessions

- `id` primary key
- `candidate_id` foreign key
- `start_time`
- `deadline`
- `end_time`
- `status`
- `submitted_at`
- timestamps

### candidate_answers

- `id` primary key
- `session_id` foreign key
- `question_id` foreign key
- `selected_answer`
- `is_correct`
- timestamps
- unique `(session_id, question_id)`

### results

- `id` primary key
- `candidate_id` foreign key
- `session_id` unique foreign key
- aggregate counts and marks
- `percentage`
- `submission_status`
- `submitted_at`

### admin_users

- `id` primary key
- `username` unique
- `password_hash`
- `created_at`
- `last_login`

## Constraints and indexes

- Foreign keys enforce candidate/session/question relationships.
- Candidate answers have a unique session/question pair.
- Results have a unique session id.
- Answer and correct answer values are constrained to A-D.
- Candidate, session, result, and admin indexes support filters and dashboard queries.

## Data movement

- Candidate details -> `candidates`
- Candidate session -> `exam_sessions`
- Selected answers -> `candidate_answers`
- Server-calculated totals -> `results`
- Admin dashboard -> database aggregate queries

## Backup/recovery

- Docker Compose uses a persistent MySQL volume.
- Backup container is configured for daily backups.
- Manual PowerShell backup/restore scripts exist.
- Restore was not executed in this environment.

---

# 7. API Documentation

## Candidate APIs

### POST `/api/candidate/start`

- Purpose: create candidate and exam session
- Body:
  - `name`
  - `jobRole`
  - `jobExperience`
- Response:
  - `sessionId`
  - `deadline`
  - `serverTime`
  - questions without answer keys
- Auth: none; sets signed candidate cookie
- Database: inserts candidate and session

### GET `/api/candidate/session`

- Purpose: resume/load active session
- Auth: signed candidate cookie
- Response:
  - candidate details
  - status
  - server deadline/time
  - questions
  - saved selections

### POST `/api/candidate/answers`

- Purpose: save selected answers
- Body: `{ answers: [{ questionId, selectedAnswer }] }`
- Auth: candidate cookie
- Database: upserts candidate answers
- Deadline: rejects saves after deadline

### POST `/api/candidate/submit`

- Purpose: finalize examination
- Body: optional answers array
- Auth: candidate cookie
- Database: transaction, server-side score, result insert, session update
- Duplicate: returns existing result
- Deadline: server decides submitted vs expired status

### GET `/api/candidate/result`

- Purpose: retrieve submitted result
- Auth: candidate cookie
- Response:
  - candidate details
  - session details
  - aggregate result
  - question-wise answer review

## Admin APIs

### GET `/api/admin/csrf`

- Purpose: issue signed CSRF token
- Auth: none

### POST `/api/admin/login`

- Purpose: verify admin credentials
- Body: username/password
- Auth: CSRF token
- Database: verifies bcrypt hash and updates last login

### POST `/api/admin/logout`

- Purpose: clear admin cookie
- Auth: admin JWT + CSRF

### GET `/api/admin/me`

- Purpose: verify admin session
- Auth: admin JWT

### GET `/api/admin/dashboard`

- Purpose: database-backed totals/charts
- Auth: admin JWT

### GET `/api/admin/results`

- Purpose: filtered/paginated result list
- Auth: admin JWT
- Query: search, jobRole, jobExperience, status, dateFrom, dateTo, sort, direction, page, limit

### GET `/api/admin/results/:sessionId`

- Purpose: individual candidate result and question-wise answers
- Auth: admin JWT

### GET `/api/admin/export.csv`

- Purpose: CSV export
- Auth: admin JWT

## Health

### GET `/api/health`

- Purpose: database health check
- Response: status and timestamp

---

# 8. Frontend

## Candidate pages

### `/`

- Candidate details form
- Exactly Name, Job Role, Job Experience
- Inline validation
- Start Test

### `/exam.html`

- Server-loaded questions
- Radio options
- Progress and unanswered counts
- Server deadline timer
- Answer save status
- Manual submit confirmation
- Automatic deadline submission

### `/result.html`

- Candidate details
- Aggregate result
- Submission status/time
- Question-wise answer review
- Print

## Admin pages

### `/admin/login.html`

- Username/password login
- CSRF token load
- Error display

### `/admin/index.html`

- Protected dashboard
- Statistics cards
- Canvas charts
- Search/filter/sort/pagination
- CSV export
- 10-second polling
- Logout

### `/admin/result.html`

- Protected individual result
- Candidate/session/result details
- Question-wise answers
- Print

## UI/UX status

- Responsive CSS for desktop/mobile
- No frontend framework
- No external font/icon dependency
- No loading spinners
- Inline error handling
- Browser `confirm` is replaced by custom submit modal on candidate exam
- Print CSS exists
- Browser-level accessibility testing is absent

---

# 9. Security

## Implemented controls

- Signed HttpOnly candidate/admin cookies
- JWT authorization
- bcrypt password hashing
- CSRF token for admin login/logout
- Helmet security headers
- Content Security Policy
- SameSite strict cookies
- Secure cookies in production
- Rate limiting
- Parameterized SQL
- Server-side answer correctness
- Server-side deadline
- Duplicate submission protection
- Unique result session constraint
- Database transaction on submission
- Admin UI route guard
- Candidate answer key not returned before submission
- `.env` and `.env.production` excluded by Git/Docker ignore

## Existing credential risk

The existing `.env` contains AWS-style credential values. They are not reproduced here. The current source does not reference them, but they remain a critical exposure risk.

## Remaining security work

- Revoke/rotate existing credentials
- Remove credentials from repository history/public locations
- Add secret scanning
- Verify HTTPS and trusted proxy configuration
- Add browser security tests
- Add production database least-privilege user
- Add account lockout or stronger admin login throttling

---

# 10. Testing and Code Quality

## Tests

`npm test` runs 6 tests:

- Existing question data integrity
- Candidate detail/answer validation
- Candidate start/session/save/submit/result
- Server-side score correctness
- Duplicate submission handling
- Admin authentication/dashboard
- Protected admin UI redirect

All 6 tests pass.

## Syntax and dependency checks

- Backend JavaScript syntax checked
- Candidate/admin frontend JavaScript syntax checked
- `npm audit --audit-level=high` reports 0 vulnerabilities
- Docker Compose configuration validated

## Not verified

- Real MySQL integration
- Docker container execution
- Browser end-to-end behavior
- Production HTTPS
- Backup restore
- Load/concurrency testing

## Code quality

- Clear module separation
- Parameterized database queries
- Transactional finalization
- No third-party frontend framework
- Custom validation and error handling
- JSON logging
- No test fixture secrets

---

# 11. Deployment

## Local

- `npm install`
- Set `DB_DIALECT=sqlite`
- `npm run db:init`
- `npm run admin:create`
- `npm run dev`

## Production

- Copy `.env.production.example` to `.env.production`
- Replace placeholders
- Configure MySQL
- `npm run db:init`
- `npm run admin:create`
- `npm start`

## Docker

- `docker compose --env-file .env.production up -d --build`
- App, MySQL, and backup containers
- Persistent database volume
- Automatic restart
- Health checks

## External requirements

- HTTPS domain/certificate
- Reverse proxy/load balancer
- Production database access restriction
- DNS
- Monitoring/alerting
- Backup retention policy
- Restore testing

---

# 12. Known Issues and Limitations

1. Existing `.env` credential artifact remains.
2. Real MySQL execution is not verified.
3. Docker daemon was unavailable for container execution.
4. Browser E2E tests are absent.
5. No production monitoring or alerting provider is configured.
6. Candidate `POST /answers` performs one question lookup per answer; 30 answers can produce 30 queries.
7. Admin dashboard chart labels may be crowded with many unique roles.
8. Candidate result page exposes answer review after submission, as intended.
9. `admin` login password is hidden in interactive setup; piped setup input is for automation/tests.
10. Existing root `index.html` remains a legacy static app and is not the server-served candidate page.

---

# 13. Future Roadmap

## Immediate

- Rotate existing credentials
- Remove `.env` from repository history/public locations
- Add secret scanning
- Run real MySQL integration tests

## Short term

- Add browser E2E tests
- Add database migration/version tracking
- Add structured audit logs
- Add admin account lockout and password policy
- Optimize answer batch saving

## Production

- Configure HTTPS/reverse proxy
- Configure managed MySQL
- Configure monitoring and alerts
- Test backup and restore
- Add infrastructure-as-code
- Add CI/CD

## Product expansion

- Question management UI
- Candidate invitation links
- Reattempt policy
- Configurable test duration
- Admin export filters
- Role-based admin permissions
- Candidate privacy/retention policy

---

# 14. Verified Facts and Unknowns

## Verified

- 30 questions exist in `questions.js`
- All questions have four options and valid answer indexes
- Candidate details contain only Name, Job Role, and Job Experience
- No candidate answer key is returned before submission
- Server-side scoring is implemented
- Result uniqueness is enforced
- Admin APIs require JWT
- Admin mutations require CSRF
- Tests pass
- Docker Compose syntax validates

## Unknown or unverified

- Whether existing AWS credentials are valid or revoked
- Whether `.env` was previously committed/published
- Whether MySQL works with the exact production server/version
- Whether Docker containers run in the target hosting environment
- Whether HTTPS and domain configuration are correct
- Whether backup container image and restore command work on target platform
- Whether the UI works across all target browsers
- Whether the platform has been load-tested
