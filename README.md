# Student Management System — Registry Module

A focused web application for the core daily work of a Registry team: enrolling students,
tracking what they owe and have paid, receiving assessment submissions, and publishing results.

**Stack:** Next.js 16 (App Router) · PostgreSQL 16 · Prisma 6 · Tailwind CSS v4 · shadcn/ui (Radix) · TypeScript

## Quick start (local)

Prerequisites: Node.js 20+, Docker.

```bash
git clone https://github.com/thtauhid/student-management-system-registry.git
cd student-management-system-registry

cp .env.example .env
# generate a session secret and paste it into .env:
openssl rand -base64 32

docker compose up -d          # PostgreSQL on localhost:5433
npm install
npx prisma migrate deploy     # apply committed migrations
npm run db:seed               # demo data (see accounts below)
npm run dev                   # http://localhost:3000
```

Production build: `npm run build && npm run start`.

### Demo accounts (seeded data only — not real credentials)

| Role | Email | Password |
|---|---|---|
| Registry Staff | `amina@staff.local` | `staff-demo-pass` |
| Student (Fatima Khan) | `fatima@student.local` | `student-demo-pass` |
| Student (any other seeded student) | `zara@student.local`, `daniel@student.local`, `priya@student.local`, `marcus@student.local`, `tom@student.local` | `student-demo-pass` |

### Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (default matches `docker-compose.yml`) |
| `SESSION_SECRET` | Yes | Signs session cookies (min. 32 characters; generate with `openssl rand -base64 32`) |
| `UPLOAD_DIR` | No | Directory for uploaded submission files (default `uploads/`, git-ignored) |
| `MAX_UPLOAD_MB` | No | Maximum submission file size in MB (default `10`) |

Never commit a real `.env` — only `.env.example` is tracked.

## What it does

### Staff (Registry Administrator)
- **Dashboard** — totals by enrolment status, outstanding balance, an overdue-fees worklist
  with aging buckets (1–30 / 31–60 / 61+ days), assessments closing within 48 hours with
  submission progress, ungraded-submission count, and recent audit activity.
- **Students** — create records with an auto-generated Student ID (`SMS-2026-0007`), search by
  name/ID/email, filter by programme and status, and open a detail page covering profile,
  charges/payments with live balance, submissions/results, and a full status-change history.
  Staff can correct a record (name, email, date of birth, programme, academic year — the
  Student ID never changes, and a linked login's email moves with the record), change
  enrolment status (with a recorded reason), create the student's login account at
  enrolment, and reset passwords later.
- **Programmes** — catalogue with code, name, and the default fee used when assigning fees;
  each programme page shows its students/balances and lets staff correct the code, name,
  default fee or duration (fee changes only affect fees assigned afterwards).
- **Fees & Payments** — assign a fee (defaults to the programme fee; duplicates are rejected),
  record payments by reference number (duplicates rejected), and see a live ledger per student.
  Balances are always computed from charges − payments, never stored.
- **Assessments** — create assessments (title, module, deadline), track submission progress,
  edit the title, module or deadline, and see per-student submission status (on time / late / not submitted).
- **Results** — enter a 0–100 grade per submitted student, see the derived classification
  (Distinction ≥70, Merit ≥60, Pass ≥40, otherwise Not passed), then publish or withhold
  **per student**, or bulk-publish an assessment and withhold individuals afterwards.
- **Audit Log** — a filterable trail of who did what: payments, fees, grades, publishing,
  status changes, password resets, submissions, and more.
- **CSV exports** — students (with balances), payments ledger, submissions/results, and a
  per-student statement with running balance. Formula-injection-safe escaping.

### Students
- **My Overview** — balance and due date, next deadline, published results, submission counts.
- **Submit Work (Classwork)** — a Google-Classroom-style flow: assignment list with status
  pills → assignment page with a "Your work" card (attachment, Turn in/Unsubmit, replace
  file with version history). Late submissions are accepted and flagged; the late flag is
  snapshotted at upload and never changes if the deadline is later edited. Turn in is
  disabled until a file is added, and locked once graded.
- **My Fees** — charges, recorded payments, and outstanding balance (students don't record
  their own payments — staff do).
- **My Marksheet** — grades and classifications **only after staff publish them**; unpublished
  work shows "Not yet published" with no score anywhere (enforced in the API payload too).

## Key design decisions

- **One Next.js app is the whole backend** (Route Handlers + Server Components → Prisma →
  PostgreSQL). No separate backend framework, no mock data — every screen reads the real database.
- **Simple credentials auth** (the assessment allows a role toggle; we built real logins):
  bcryptjs-hashed passwords, `jose` HS256 session cookie (httpOnly, 7-day expiry), a
  `proxy.ts` optimistic cookie check, and real session + role + ownership checks in every
  layout and API route. Students can only ever access their own records (403 otherwise).
  Limitation: sessions are stateless, so a password reset does not revoke existing tokens.
- **Student IDs** come from a per-year counter row incremented inside the create transaction,
  so concurrent enrolments can't collide; formatting is `SMS-<year>-<zero-padded sequence>`.
- **Money is `Decimal` end-to-end** and balances are computed, never stored.
- **Overdue** means balance > 0 and the earliest fee due date has passed; assignment of a fee
  requires one fee of the same description per student per year (DB unique constraint).
- **Submissions are versioned**: one submission per student per assessment, every upload a new
  version with its own late flag. **Grades require a submission** and are locked once entered
  work is graded (no further uploads).
- **Classification is derived** by one shared `classify()` function (unit-tested at 39/40,
  59/60, 69/70 boundaries).
- **Files** are validated by MIME type and size (PDF/DOCX, default 10 MB), stored under
  server-generated names in `UPLOAD_DIR`, and served only to staff or the owning student.
  For production this local-disk store swaps for S3-compatible storage at `lib/storage.ts`.
- **Not built, deliberately**: notifications/email (not requested by the brief — overdue and
  deadline surfacing live on the dashboard instead), payment gateway (payments are recorded
  by reference, as a Registry desk does), and a separate backend service.

## Testing

```bash
npm test   # Vitest unit tests: classification boundaries, Decimal balance/overdue math, CSV escaping
```

During development every slice was also verified end-to-end against a production build:
auth flows and role redirects, duplicate guards (409s), sequential ID generation, upload
type/size rejection, cross-student download 403s, withheld-grade invisibility in API and
HTML, CSV statement arithmetic, and seeded-data checks across all four statuses.

## Project structure

```
app/
  (staff)/        dashboard, students, programmes, fees, assessments, results, audit
  (student)/my/   overview, classwork (submit work), fees, marksheet
  api/            route handlers: auth, students, programmes, fees, payments,
                  assessments, submissions, grades, exports
  login/          credentials sign-in
lib/              db (Prisma singleton), auth, audit, classify, money, queries,
                  csv, storage, format, api helpers
components/       shadcn/ui primitives + app components (sidebar, forms, badges)
prisma/           schema.prisma, migrations, seed.ts
tests/            Vitest unit tests
```

## How AI was used

This project was built with an AI coding agent (Claude-based, via OpenCode) as the primary
pair-programming tool, with the developer directing scope, design, and approvals at each stage:

- **Planning** — the agent extracted the assessment PDF, mapped requirements to the scoring
  rubric, and drafted the build plan. The developer then corrected/constrained it: hard
  requirements re-read from the PDF (no separate backend, no mock data, `.env.example` only),
  auth upgraded from a role toggle to real credentials login, a stretch-feature tier
  (audit log, exports, dashboard worklists, bulk publish) chosen explicitly, and notifications
  excluded because the brief never asks for them.
- **UI first** — before any Next.js code, the agent built a static HTML/CSS prototype
  (multiple subagents in parallel against one design system). The developer reviewed it live
  over Tailscale and drove three redesign rounds: font selection (Georgia/system → Inter),
  a declutter pass (softer badges, no shadows, duplicate controls removed), and a
  Google-Classroom-style rebuild of the submission experience. Only after approval was the
  UI rebuilt in Next.js + Tailwind + shadcn.
- **Implementation** — the agent wrote the app slice by slice (scaffold/auth → students →
  fees → submissions → results → exports/audit), reading the installed Next.js 16 docs for
  breaking changes (e.g. `proxy.ts` replacing middleware) instead of relying on memory.
- **Verification** — the developer's workflow required evidence per slice: production builds,
  HTTP smoke tests with assertions on status codes and payloads (including negative tests:
  duplicate references, cross-student access, withheld grades), screenshots of the UI, and
  unit tests for classification, money math, and CSV escaping. Several bugs were caught by
  these checks and fixed before committing (e.g. formula-escaping of negative CSV numbers,
  disabled-button styling, statement chronology in seed data).

All AI output was reviewed, run, and tested by the developer, who owns the final code and
the product decisions recorded above. A detailed local AI diary was kept during the build;
it's summarised here because the diary itself is a local-only working note.

## Notes on the demo data

`npm run db:seed` loads 2 programmes, 6 students covering all four enrolment statuses
(paid-in-full, part-paid, overdue, deferred, withdrawn, completed), 3 assessments, on-time
and late submissions, and published/withheld grades across all classifications. All dates
are relative to the seed run date, so the demo (open vs. closed assessments, overdue
balances) works whenever it is run.
