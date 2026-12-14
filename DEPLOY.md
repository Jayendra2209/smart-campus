# Deploying SmartCampus to a Public URL (PostgreSQL + Vercel)

This guide walks you through connecting a free managed PostgreSQL database (**Neon** or **Supabase**) and deploying **SmartCampus** to **Vercel** for a live, mobile-accessible public link.

---

## 1. Provision a Free PostgreSQL Database

### Option A: Neon (Recommended — Instant Serverless Postgres)
1. Sign up at [neon.tech](https://neon.tech) and create a new project (e.g., `smart-campus`).
2. Copy the **Connection String** from the Neon dashboard:
   ```text
   postgresql://neondb_owner:PASSWORD@ep-xyz.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```

### Option B: Supabase
1. Sign up at [supabase.com](https://supabase.com) and create a new project.
2. Go to **Project Settings → Database → Connection string → URI**.
3. Use the **Transaction/Session Pooler** URI for serverless Vercel deployments (or add `?pgbouncer=true` if using transaction pooling):
   ```text
   postgresql://postgres.[project-ref]:[YOUR-PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true
   ```

---

## 2. Initialize & Seed Your Production Database

From your local machine inside the `smart-campus` directory:

1. Temporarily set your production PostgreSQL URL in `.env` (or pass it inline in PowerShell / Bash):
   ```bash
   # Bash / macOS / Linux
   export DATABASE_URL="postgresql://..."
   npm run db:push
   npm run db:seed
   ```
   ```powershell
   # Windows PowerShell
   $env:DATABASE_URL="postgresql://..."
   npm.cmd run db:push
   npm.cmd run db:seed
   ```

   This creates all normalized tables, foreign keys, unique constraints, and indexes, then seeds:
   - 16 users (including the 3 demo accounts: `admin@campus.edu`, `faculty@campus.edu`, `student@campus.edu` — password `Password123!`)
   - 3 buildings, 10 rooms, 5 courses, 10 bookings, 8 maintenance tickets, 240+ attendance logs, and 280+ IoT sensor readings.

2. *(Optional)* Switch `.env` back to `DATABASE_URL="file:./dev.db"` if you want to continue testing against local SQLite afterwards.

---

## 3. Deploy to Vercel (Zero-Config Build)

1. Push the `smart-campus` directory to a GitHub, GitLab, or Bitbucket repository (note: `.env` and `prisma/*.db` are gitignored; `.env.example` is committed).
2. Log in at [vercel.com](https://vercel.com) → **Add New → Project** and import your repository.
3. Keep the default Framework Preset (**Next.js**). The build command in `package.json` already runs:
   ```text
   node scripts/db-prepare.mjs && prisma generate && next build
   ```
   When `DATABASE_URL` starts with `postgresql://`, `db-prepare.mjs` automatically configures `prisma/schema.prisma` for PostgreSQL before generating the Prisma Client.
4. Under **Environment Variables**, add:
   - `DATABASE_URL` = your Neon or Supabase PostgreSQL connection string
   - `JWT_SECRET` = a strong random 32+ character string (generate with `openssl rand -base64 32`)
   - `NEXT_PUBLIC_APP_NAME` = `SmartCampus`
5. Click **Deploy**.

Once deployed, Vercel provides a public HTTPS URL (e.g. `https://smart-campus-xxx.vercel.app`) accessible from desktop and mobile browsers, with one-click demo login buttons on `/login`.
