# PestControlERP

Production-ready, database-driven Pest Control Management System built with Next.js App Router, strict TypeScript, PostgreSQL, Prisma ORM, Tailwind CSS, shadcn/ui, Zod, React Hook Form, Lucide React, and Recharts.

## Architecture Overview

```text
src/
├── app/
│   ├── (auth)/              # Login & Initial Admin Setup pages
│   ├── (dashboard)/         # Authenticated operations pages (Dashboard, Customers, Sites, Contracts, Schedule, Import, Technicians)
│   └── api/                 # RESTful JSON API routes (cookie + Bearer JWT ready for future Android app)
├── components/
│   ├── ui/                  # shadcn/ui primitives
│   ├── layout/              # Collapsible sidebar & responsive mobile drawer
│   ├── dashboard/           # Live KPIs, date selector, Recharts 7-day volume chart, schedule table
│   ├── customers/           # Customer directory & detail views
│   ├── sites/               # Customer sites / properties management
│   ├── contracts/           # Contract & multi-service schedule management
│   ├── schedule/            # Service schedule & carry-forward workflow
│   ├── technicians/         # Technician roster & availability
│   └── imports/             # Multi-step December Excel import workflow
├── lib/                     # Prisma singleton, JWT/password auth, UTC date-only helpers, error handling
├── modules/                 # Shared domain enums, labels, and defaults
├── server/
│   ├── validations/         # Zod schemas
│   ├── repositories/        # Prisma data access layer
│   └── services/            # Business logic, transactions, Excel parsing, schedule generation
└── types/                   # Shared TypeScript interfaces
```

## Prerequisites

- **Node.js** 20+ (and **npm** only — do not use pnpm or yarn)
- **PostgreSQL** 15+ (either a local PostgreSQL instance, Docker via `docker-compose.yml`, or a managed PostgreSQL database)

## Setup & Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your PostgreSQL connection string and a secure `AUTH_SECRET`:

```bash
cp .env.example .env
```

Required variables in `.env`:
- `DATABASE_URL` — PostgreSQL connection string (e.g. `postgresql://postgres:postgres@localhost:5434/pestcontrol_erp?schema=public`)

### 3. Start PostgreSQL (Optional Docker Compose)

If using the included `docker-compose.yml` (binds to port `5434` to avoid conflicting with existing local Postgres instances on `5432`):

```bash
docker compose up -d
```

### 4. Initialize the Database & Generate Prisma Client

```bash
npx prisma generate
npx prisma migrate deploy
```

### 5. Run the Application

Development server:

```bash
npm run dev
```

Production verification & start:

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

## December Excel Import Instructions

1. Sign in as an administrator and navigate to **Excel Import** (`/schedule/import`).
2. Upload the client's `.xlsx`, `.xls`, or `.csv` schedule workbook.
3. Choose the worksheet if the workbook has multiple tabs.
4. Review the auto-detected column mappings and map your spreadsheet columns to:
   - **Required per row**: `Customer Name`, `Site Address`, `Service Type`, `Scheduled Date`
   - **Optional**: `Company Name`, `Customer Type (B2B/B2C)`, `Contact Phone`, `Site Name`, `Area`, `Property Type`, `Assigned Technician`, `Visit Status`, `Notes`
5. Click **Validate & Preview Import** to inspect:
   - Total rows
   - Valid rows ready for import
   - Duplicate rows (both within the spreadsheet and against existing database records)
   - Invalid rows with exact rejection reasons
6. Click **Import Valid Rows** to commit inside a single PostgreSQL transaction. Original spreadsheet row values are preserved in `ImportRow.rawData` for audit traceability. No missing customer, technician, or service information is fabricated.

## Implemented Features (Phases 1–3)

- **Authentication & API Security**: `bcryptjs` password hashing, HTTP-only cookie + `Authorization: Bearer <token>` JWT verification (ready for future Android technician app), Next.js `proxy.ts` route protection, and `/setup` bootstrap.
- **Operations Dashboard**: Live PostgreSQL KPIs (Active Customers, Today's/Selected Date Scheduled, Completed, Pending, Cancelled, Upcoming), Today / Tomorrow / Custom Date selector, Recharts 7-day breakdown chart, recent service activity, and searchable/filterable schedule table with quick technician assignment and status updates.
- **Customer & Site Management**: B2B/B2C accounts, soft archiving (preserves financial & service history), multiple sites per customer, site property types & areas, configurable per-customer 24h pre-visit reminder flag (defaults ON for B2C, OFF for B2B).
- **December Excel Import**: Worksheet inspection, flexible column mapping, validation, duplicate detection, rejection reporting, and transactional persistence with raw row traceability.
- **Service Schedule & History**: Daily & date-range filtering, manual visit creation, historical technician assignment tracking (`TechnicianAssignment`), and incomplete visit carry-forward preserving `originalScheduledDate`.
- **Contract & Technician Foundations**: Multi-service contracts with independent service and payment frequencies, automatic visit generation, and technician roster with availability & daily assignment counts.

## Intentionally Deferred Features

- **Payment Recording & Overdue Ledger UI**: Database tables (`Payment`, `PaymentSchedule`) and contract installment schedule generation are in place; manual payment collection UI and overdue alerts are deferred to the next phase.
- **Reports & Analytics Exports**: Advanced financial and SLA reporting views.
- **Settings & Notification Dispatch**: Automated WhatsApp / SMS reminder gateway integration (reminder preferences are stored and configurable per customer).
- **Technician Android Application / Capacitor**: Backend JWT Bearer auth and technician models are structured for mobile reuse; mobile UI is deferred per Phase 1–3 scope.
