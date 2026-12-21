# Bunk Management System (BMS)

A mobile-first student attendance tracking, timetable management, and **75% attendance / safe-bunk planning** web application built with **Next.js 16**, **Neon PostgreSQL**, **Neon Auth**, and an **AI Bunk Assistant** powered by **OpenRouter**.

---

## Key Features

- **Authentication & 90-Day Sessions**: Email/password sign-up & sign-in and **Continue with Google** via Neon Auth (`@neon/auth`), with 90-day session persistence.
- **Student Onboarding & Department Catalog**: Guided onboarding capturing Course/Program (B.Tech, M.Tech, Diploma, Ph.D., BCA, BBA, MBA, MCA, B.Pharm, M.Pharm, BDS, MDS, MBBS, MD/MS, or Custom), Branch/Specialization, Academic Year, and Semester Dates.
- **Smart Timetable Builder (`/schedule`)**:
  - Supports **1–7 working days/week**, custom college start/end times, configurable **lunch breaks** (e.g. `12:30` or `12:45`), **1-hour Theory Lectures**, and automatic **2-hour Lab** slot booking.
  - Tracks **3 Sessionals & End Semester Exam** periods so exam dates are excluded from regular attendance counts.
  - Allows updating semester start/end dates or editing subjects/slots anytime without wiping existing records, plus resetting the schedule for a new semester in Profile.
  - Mobile-first numeric steppers (`−` / `+`), thumb-friendly toggle pills, and high-contrast date/time pickers.
- **Daily Attendance Tracking (`/`)**:
  - Resets daily at **12:00 AM IST (`Asia/Kolkata`)** both locally and on Vercel.
  - Displays today's scheduled lectures and 2-hour labs with optimistic checkbox toggling (zero-lag UI).
  - Unchecked classes on past dates automatically count as absent once the date rolls over.
  - Supports marking **Today is a Holiday** (plus built-in holiday exclusions like Dec 25) and shows rest messages on off-days or active exam weeks.
- **Analytics Dashboard (`/dashboard`)**:
  - Overall attendance donut chart and **subject-wise pie charts** showing **Theory Lectures** and **Labs** separately under each subject card.
  - Automatic **Critical (<75%)** and **Warning (75%–79%)** alerts, along with exact "classes needed to reach 75%" or "safe classes you can miss" hints.
- **AI Bunk Assistant (`/assistant` & Floating Drawer)**:
  - Combines a deterministic attendance/bunk calculator (`lib/bunk-planner.ts`) with OpenRouter LLM responses (`google/gemma-3-27b-it:free` by default) to answer natural-language questions in English, Hinglish, or Gujarati (written in English script) using your real timetable, exam dates, and attendance history.
- **Glassmorphic Hybrid UI & Themes**: Light and Dark mode support, mobile-friendly navigation drawer, and meme-powered loading states.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 16.5.3](https://nextjs.org/) (App Router, Turbopack, Cache Components) |
| UI & Styling | [React 19.3.1](https://react.dev/), [Tailwind CSS 4.3.3](https://tailwindcss.com/) |
| Language | TypeScript 5 |
| Database | [Neon Serverless PostgreSQL](https://neon.tech/) (`@neondatabase/serverless`) |
| Authentication | [Neon Auth](https://neon.tech/docs/guides/neon-auth) (`@neon/auth`) |
| AI Assistant | [OpenRouter](https://openrouter.ai/) (`OPENROUTER_API_KEY`, `OPENROUTER_MODEL`) |

---

## How It Works

1. **Sign Up / Sign In (`/auth/sign-up`, `/auth/sign-in`, `/auth/callback`)**:
   - Users authenticate via Email/Password or Google OAuth. New users are routed to `/onboarding` to complete their academic profile.
2. **Onboarding (`/onboarding`)**:
   - Stores course, branch, year, semester start/end dates, and referral source in `student_profiles`.
3. **Schedule Creation (`/schedule`)**:
   - Users configure semester number, working days, exam dates, subjects (Lecture / Lab / Both), daily timings, and slot assignments.
   - Subjects are also indexed department-wise in Neon PostgreSQL (`lib/department-db.ts`).
4. **Daily Attendance & 75% Math (`lib/attendance.ts`)**:
   - Iterates from `semester.start_date` to `min(todayIST, semester.end_date)`.
   - Skips off-days, marked holidays, default holidays, and configured exam periods (`sessional_1`, `sessional_2`, `sessional_3`, `end_sem`).
   - Past dates without a `'present'` record count as `'absent'`; today's unchecked slots remain `'pending'` until checked or the day ends at 12:00 AM IST.
   - Triggers **Warning** alerts at `75%–79.9%` and **Critical** alerts below `75%` when `conducted > 0`.
5. **AI Bunk Planner (`/api/chat`, `lib/bunk-planner.ts`)**:
   - Computes exact remaining lectures/labs through `semester.end_date` (excluding exam weeks and holidays) before passing verified numbers to OpenRouter so the assistant never hallucinates attendance math.

---

## Project Structure

```text
├── app/
│   ├── page.tsx                  # Today's attendance view (or Landing page when signed out)
│   ├── TodayAttendanceClient.tsx # Optimistic daily attendance & holiday toggles
│   ├── api/
│   │   ├── auth/[...path]/       # Neon Auth route handler
│   │   └── chat/                 # AI Bunk Assistant API & chat history
│   ├── assistant/                # Dedicated AI Assistant page
│   ├── attendance/actions.ts     # Server actions for attendance & holidays
│   ├── auth/                     # Sign-in, Sign-up, OAuth callback
│   ├── dashboard/                # Analytics dashboard & subject-wise pie charts
│   ├── onboarding/               # First-time student profile setup
│   ├── profile/                  # Profile editor & semester reset
│   └── schedule/                 # 3-step timetable builder & quick date editor
├── components/
│   ├── AssistantChat.tsx         # Floating drawer & full-page chat UI
│   ├── LandingExperience.tsx     # Animated landing page for unauthenticated visitors
│   ├── Loader.tsx                # Meme-based loading states & spinners
│   ├── Navbar.tsx                # AppShell (desktop sidebar + mobile drawer + theme toggle)
│   ├── ProgramBranchFields.tsx   # Course, branch, year, division & batch selectors
│   └── ThemeProvider.tsx         # Light/Dark mode provider
├── lib/
│   ├── attendance.ts             # Attendance aggregation, alerts & holiday/exam filtering
│   ├── branches.ts               # University faculty, course & branch catalog
│   ├── bunk-planner.ts           # Deterministic bunk/attendance calculator
│   ├── db.ts                     # Neon serverless SQL client
│   ├── department-db.ts          # Department-wise subject table helpers
│   ├── schedule-data.ts          # Active semester, subjects, slots & exam queries
│   ├── student.ts                # Session & student profile helpers
│   └── time-slots.ts             # IST date helper & ~1-hr / 2-hr slot generator
└── proxy.ts                      # Route protection & public route configuration
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials:

```env
DATABASE_URL="postgresql://user:password@your-neon-host/neondb?sslmode=require&channel_binding=require"
NEON_AUTH_BASE_URL="https://your-endpoint.neonauth.region.aws.neon.tech/neondb/auth"
NEON_AUTH_COOKIE_SECRET="replace-with-openssl-rand-base64-32"
OPENROUTER_API_KEY="sk-or-v1-optional-free-key"
OPENROUTER_MODEL="google/gemma-3-27b-it:free"
```

---

## Getting Started

Before starting this version, run `extra-lectures.sql` once on the Neon database configured in `DATABASE_URL`. Skip this step if the `extra_lectures` table already exists. The script assumes the base timetable tables have been created.

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Create `.env.local` using `.env.example`.
3. **Run the development server**:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).
4. **Lint & Production Build**:
   ```bash
   npm run lint
   npm run build
   ```

---

## Deployment Notes (Vercel)

- Add all environment variables from `.env.example` in **Vercel → Project Settings → Environment Variables**.
- Add your Vercel domain (e.g., `https://*.vercel.app` or your custom domain) to **Neon Console → Auth → Trusted Domains** so sign-in/sign-up requests do not return `HTTP 403`.
- Daily attendance rollovers use `Asia/Kolkata` (`getTodayISTDateISO` in `lib/time-slots.ts`), ensuring midnight IST resets even on UTC-hosted Vercel servers.
