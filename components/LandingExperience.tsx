'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTheme } from '@/components/ThemeProvider';

interface PhaseItem {
  num: string;
  route: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
}

const PHASES: PhaseItem[] = [
  {
    num: '01',
    route: 'bms.app/onboarding',
    title: 'Sign Up & Academic Onboarding',
    subtitle: 'Email/Password or Google in seconds',
    description:
      'Create your account and complete a one-time onboarding form: choose your Course (B.Tech, M.Tech, Diploma, BCA, MBBS, etc.), Branch shorthand (CE, IT, EC, IC, ME, CH, etc.), and Academic Year.',
    highlights: [
      'Returning sign-ins skip onboarding automatically',
      'Update course, branch, or year anytime in Profile',
      'Stay signed in without logging in every day',
    ],
  },
  {
    num: '02',
    route: 'bms.app/schedule',
    title: '3-Step Timetable Setup',
    subtitle: 'Subjects, college timings & 2-hour labs',
    description:
      'Add your subjects (Lecture, Lab, or both), set your working days (1–7), configure start/end times and lunch break, and assign slots day-by-day until the last working day.',
    highlights: [
      'Auto-splits ~1 hr slots around your lunch break',
      'Labs automatically book 2 consecutive hours',
      'Edit your timetable later without losing attendance',
    ],
  },
  {
    num: '03',
    route: 'bms.app/',
    title: 'Daily Attendance & Holiday Mode',
    subtitle: 'Check off classes non-stop as you go',
    description:
      'Open BMS each day to view today’s scheduled classes. Check off what you attended with automatic background saving, mark Holidays when college is closed, or rest on off-days.',
    highlights: [
      'Unchecked past classes auto-count as absent after midnight',
      'Holiday toggle excludes the entire day from calculations',
      'Built-in default holidays (e.g., Dec 25) handled automatically',
    ],
  },
  {
    num: '04',
    route: 'bms.app/dashboard',
    title: 'Pie-Chart Analytics & 75% Alerts',
    subtitle: 'Separate Lecture & Lab tracking per subject',
    description:
      'View your overall semester attendance card and subject-wise dual pie charts (Lecture and Lab shown separately). Get early warnings at 75%–79% and critical alerts below 75%.',
    highlights: [
      'Shows exact classes you can bunk or must attend',
      'Early warning banner when attendance hits 75%–79%',
      'Reset schedule for a new semester anytime in Profile',
    ],
  },
];

function PhaseScreenPreview({ phaseIndex }: { phaseIndex: number }) {
  const phase = PHASES[phaseIndex];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white/85 shadow-lg dark:border-zinc-800 dark:bg-zinc-950/85">
      {/* Browser Window Top Bar */}
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-100/80 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#059669]/80" />
        </div>
        <span className="rounded-md bg-white/80 px-3 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-zinc-800 dark:text-zinc-300">
          {phase.route}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60EFFF]">
          Phase {phase.num}
        </span>
      </div>

      {/* Screen Body */}
      <div className="p-5">
        {phaseIndex === 0 && (
          <div className="flex flex-col gap-3">
            <div className="border-b border-slate-200/70 pb-2 dark:border-zinc-800">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB] dark:text-[#60EFFF]">
                Onboarding
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-zinc-100">
                Complete your student profile
              </p>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[10px] text-slate-500">Course / Program</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  B.Tech (4 Years)
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[10px] text-slate-500">Branch</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Computer Engineering (CE)
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[10px] text-slate-500">Academic Year</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  2nd Year
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-[10px] text-slate-500">Referral Source</p>
                <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Friend or Classmate
                </p>
              </div>
            </div>
            <div className="btn-corporate mt-1 rounded-lg py-2 text-center text-xs font-semibold">
              Complete Registration &amp; Continue →
            </div>
          </div>
        )}

        {phaseIndex === 1 && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="badge-present rounded-lg py-1.5 text-center text-[11px] font-semibold">
                1. Subjects
              </div>
              <div className="badge-present rounded-lg py-1.5 text-center text-[11px] font-semibold">
                2. Timings
              </div>
              <div className="btn-corporate rounded-lg py-1.5 text-center text-[11px] font-semibold">
                3. Timetable
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    08:30 AM – 09:30 AM
                  </p>
                  <p className="text-[11px] text-slate-500">Core Subject A</p>
                </div>
                <span className="hero-oceanic rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Lecture (1h)
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    09:30 AM – 11:30 AM
                  </p>
                  <p className="text-[11px] text-slate-500">Practical Session B</p>
                </div>
                <span className="btn-corporate rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Lab (2h)
                </span>
              </div>
              <div className="badge-warning rounded-full py-0.5 text-center text-[10px] font-semibold">
                Lunch Break (12:30 PM – 01:15 PM)
              </div>
            </div>
            <div className="flex justify-end">
              <span className="btn-corporate rounded-lg px-3 py-1.5 text-[11px] font-semibold">
                Next Day (Tuesday) →
              </span>
            </div>
          </div>
        )}

        {phaseIndex === 2 && (
          <div className="flex flex-col gap-3">
            <div className="hero-oceanic flex items-center justify-between rounded-xl px-4 py-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-white/85">
                  Semester 4 · Monday
                </p>
                <p className="text-sm font-bold text-white">
                  Total Present Today: 2 / 3
                </p>
              </div>
              <span className="rounded-lg bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white">
                Auto-Saved
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between rounded-lg border border-[#059669]/40 bg-emerald-50/40 px-3 py-2 dark:bg-emerald-950/20">
                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Subject 1 · Lecture
                </span>
                <span className="badge-present rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Present
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  Subject 2 · Lab (2 hrs)
                </span>
                <span className="badge-warning rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  Pending
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
              <span className="text-[11px] font-medium text-slate-700 dark:text-zinc-300">
                Today is a Holiday?
              </span>
              <span className="h-4 w-4 rounded border border-slate-400" />
            </div>
          </div>
        )}

        {phaseIndex === 3 && (
          <div className="flex flex-col gap-3">
            <div className="badge-warning rounded-lg px-3 py-2 text-[11px] font-semibold">
              Warning (75%–79%): Subject 2 (Lab) is at 77.5% — attend today!
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-2 text-xs font-bold text-slate-900 dark:text-zinc-100">
                Subject Card (Dual Pie Charts)
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-2.5 rounded-lg bg-white p-2.5 dark:bg-zinc-950">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-4 border-[#059669] text-[10px] font-bold text-slate-900 dark:text-zinc-100">
                    86%
                  </div>
                  <div>
                    <span className="badge-present rounded-full px-2 py-0.5 text-[9px] font-semibold">
                      Lecture
                    </span>
                    <p className="mt-1 text-[11px] font-semibold text-slate-800 dark:text-zinc-200">
                      12 / 14
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg bg-white p-2.5 dark:bg-zinc-950">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-4 border-[#DC2626] text-[10px] font-bold text-slate-900 dark:text-zinc-100">
                    67%
                  </div>
                  <div>
                    <span className="badge-absent rounded-full px-2 py-0.5 text-[9px] font-semibold">
                      Lab
                    </span>
                    <p className="mt-1 text-[11px] font-semibold text-slate-800 dark:text-zinc-200">
                      4 / 6
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function LandingExperience() {
  const { theme, toggleTheme } = useTheme();
  const [activePhase, setActivePhase] = useState(0);

  const currentPhase = PHASES[activePhase];

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Cinematic Ambient Background Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="animate-float-slow absolute -top-28 -left-24 h-96 w-96 rounded-full bg-[#2563EB]/20 blur-3xl dark:bg-[#2563EB]/25" />
        <div className="animate-float-delayed absolute top-1/3 -right-24 h-[28rem] w-[28rem] rounded-full bg-[#60EFFF]/25 blur-3xl dark:bg-[#0974F1]/20" />
        <div className="animate-float-slow absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-[#059669]/15 blur-3xl dark:bg-[#34D399]/10" />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 border-b border-white/20 bg-gradient-to-r from-[#1E3A8A]/95 to-[#2563EB]/95 text-white shadow-md backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-xs font-extrabold text-white backdrop-blur-sm">
              BMS
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">
              Bunk Management System
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition hover:bg-white/20"
            >
              {theme === 'dark' ? (
                <>
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <Link
              href="/auth/sign-in"
              className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20 sm:text-sm"
            >
              Sign in
            </Link>
            <Link
              href="/auth/sign-up"
              className="rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-[#1E3A8A] shadow-sm transition hover:bg-white/90 sm:text-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-20 px-4 py-12 sm:px-6 lg:py-16">
        {/* HERO SECTION */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="animate-fade-up flex flex-col gap-6 lg:col-span-6">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[#2563EB]/25 bg-white/70 px-3.5 py-1 text-xs font-semibold text-[#1E3A8A] backdrop-blur-md dark:border-[#60EFFF]/25 dark:bg-zinc-900/70 dark:text-[#60EFFF]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#059669]" />
              Smart Self-Service Student Attendance Tracker
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.1] dark:text-zinc-100">
              Master Your{' '}
              <span className="bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0974F1] bg-clip-text text-transparent dark:from-[#60EFFF] dark:to-[#2563EB]">
                75% Target.
              </span>{' '}
              Never Guess a Bunk Again.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-zinc-300">
              Built for Engineering, Management, Pharmacy, and Medical students
              — set up your college timetable once, check off classes and
              practicals in seconds, and let <strong>BMS</strong> track your
              percentages, holidays, and safe bunk limits.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/auth/sign-up"
                className="btn-corporate rounded-xl px-6 py-3 text-sm font-semibold shadow-lg shadow-[#2563EB]/25 transition hover:scale-[1.02]"
              >
                Create Free Account →
              </Link>
              <Link
                href="/auth/sign-in"
                className="glass-card rounded-xl px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-white dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                Sign In to Continue
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              {[
                { val: '75%', label: 'Attendance Target' },
                { val: 'Custom', label: 'Your Timetable' },
                { val: '1-Tap', label: 'Daily Check-In' },
              ].map((stat) => (
                <div key={stat.label} className="glass-card rounded-xl p-3">
                  <p className="text-lg font-bold text-[#1E3A8A] dark:text-[#60EFFF]">
                    {stat.val}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* HERO RIGHT: FEATURE PILLARS SHOWCASE */}
          <div className="animate-fade-up lg:col-span-6">
            <div className="glass-card flex flex-col gap-4 rounded-3xl p-6">
              <div className="hero-oceanic rounded-2xl p-5 shadow-md">
                <p className="text-xs font-semibold uppercase tracking-widest text-white/85">
                  Why Students Use BMS
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Everything You Need for Stress-Free Attendance
                </h2>
                <p className="mt-1 text-xs text-white/90">
                  Designed around real college timetables, separate lab hours,
                  and holiday rules.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    badge: 'Timetable',
                    badgeCls: 'btn-corporate',
                    title: 'Custom Schedule Builder',
                    desc: '1–7 working days, custom start/end & lunch breaks, plus 2-hour lab booking.',
                  },
                  {
                    badge: 'Zero Lag',
                    badgeCls: 'badge-present',
                    title: 'Non-Stop Checkboxes',
                    desc: 'Mark all lectures at once with smooth background saving and holiday protection.',
                  },
                  {
                    badge: 'Analytics',
                    badgeCls: 'hero-oceanic',
                    title: 'Dual Pie Charts',
                    desc: 'Separate Lecture and Lab pie charts inside each subject card.',
                  },
                  {
                    badge: 'Alerts',
                    badgeCls: 'badge-warning',
                    title: 'Early 75% Warnings',
                    desc: 'Alerts start at 75%–79% and turn critical below 75% for today’s classes.',
                  },
                ].map((card) => (
                  <div
                    key={card.title}
                    className="rounded-2xl border border-white/60 bg-white/60 p-4 transition hover:-translate-y-0.5 hover:bg-white/90 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:bg-zinc-900/90"
                  >
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${card.badgeCls}`}
                    >
                      {card.badge}
                    </span>
                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-zinc-100">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-zinc-400">
                      {card.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE HOW-TO-USE WALKTHROUGH WITH PHASE SCREENSHOTS */}
        <section className="flex flex-col gap-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#2563EB] dark:text-[#60EFFF]">
              Interactive Step-by-Step Guide
            </p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
              See Every Phase Before You Start
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-zinc-400">
              Select any phase card below to inspect its screen preview and
              verify you are moving in the right direction.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Interactive Phase Cards */}
            <div className="flex flex-col gap-3 lg:col-span-5">
              {PHASES.map((phase, idx) => {
                const isActive = idx === activePhase;
                return (
                  <button
                    key={phase.num}
                    type="button"
                    onClick={() => setActivePhase(idx)}
                    className={`flex items-start gap-4 rounded-2xl p-4 text-left transition ${
                      isActive
                        ? 'btn-corporate shadow-lg shadow-[#2563EB]/20'
                        : 'glass-card hover:bg-white/90 dark:hover:bg-zinc-900/90'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#2563EB]/10 text-[#1E3A8A] dark:bg-[#60EFFF]/15 dark:text-[#60EFFF]'
                      }`}
                    >
                      {phase.num}
                    </span>
                    <div>
                      <p
                        className={`text-sm font-bold ${
                          isActive
                            ? 'text-white'
                            : 'text-slate-900 dark:text-zinc-100'
                        }`}
                      >
                        {phase.title}
                      </p>
                      <p
                        className={`mt-0.5 text-xs ${
                          isActive
                            ? 'text-white/85'
                            : 'text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        {phase.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Phase Explanation + Screen Preview */}
            <div className="glass-card flex flex-col justify-between gap-5 rounded-3xl p-6 lg:col-span-7">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="hero-oceanic rounded-full px-3 py-1 text-xs font-bold shadow-xs">
                    Phase {currentPhase.num}
                  </span>
                  <div className="flex gap-1.5">
                    {PHASES.map((p, idx) => (
                      <button
                        key={p.num}
                        type="button"
                        aria-label={`Go to phase ${p.num}`}
                        onClick={() => setActivePhase(idx)}
                        className={`h-2 rounded-full transition-all ${
                          idx === activePhase
                            ? 'w-6 bg-[#2563EB] dark:bg-[#60EFFF]'
                            : 'w-2 bg-slate-300 dark:bg-zinc-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <h3 className="mt-4 text-xl font-bold text-slate-900 sm:text-2xl dark:text-zinc-100">
                  {currentPhase.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-zinc-300">
                  {currentPhase.description}
                </p>

                {/* Visual Screen Preview of this Phase */}
                <div className="mt-4">
                  <PhaseScreenPreview phaseIndex={activePhase} />
                </div>

                <ul className="mt-4 flex flex-col gap-2">
                  {currentPhase.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-center gap-2.5 text-xs font-medium text-slate-700 sm:text-sm dark:text-zinc-300"
                    >
                      <span className="badge-present flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold">
                        ✓
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-4 dark:border-zinc-800">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={activePhase === 0}
                    onClick={() => setActivePhase((s) => Math.max(0, s - 1))}
                    className="rounded-xl border border-slate-300 bg-white/80 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-white disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    ← Prev Phase
                  </button>
                  <button
                    type="button"
                    disabled={activePhase === PHASES.length - 1}
                    onClick={() =>
                      setActivePhase((s) => Math.min(PHASES.length - 1, s + 1))
                    }
                    className="btn-corporate rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-40"
                  >
                    Next Phase →
                  </button>
                </div>

                <Link
                  href="/auth/sign-up"
                  className="text-xs font-semibold text-[#2563EB] hover:underline dark:text-[#60EFFF]"
                >
                  Start Phase 01 now →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* BOTTOM CTA BANNER */}
        <section className="hero-oceanic rounded-3xl p-8 text-center shadow-xl sm:p-12">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">
            Ready to take control of your semester attendance?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-white/90 sm:text-base">
            Set up your timetable in under 2 minutes and keep every lecture and
            lab safely above 75%.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/auth/sign-up"
              className="rounded-xl bg-white px-6 py-3 text-sm font-bold text-[#1E3A8A] shadow-md transition hover:bg-white/95"
            >
              Create Account
            </Link>
            <Link
              href="/auth/sign-in"
              className="rounded-xl border border-white/40 bg-white/15 px-6 py-3 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25"
            >
              Sign In
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
