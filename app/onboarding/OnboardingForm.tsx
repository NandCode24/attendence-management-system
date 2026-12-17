'use client';

import { useActionState } from 'react';
import { completeOnboardingAction } from './actions';

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Other'];
const REFERRAL_OPTIONS = [
  'Friend or Classmate',
  'College WhatsApp / Discord Group',
  'Instagram / Social Media',
  'Google Search',
  'YouTube',
  'Other',
];

export function OnboardingForm({
  userName,
}: {
  userName: string;
}) {
  const [state, formAction, isPending] = useActionState(
    completeOnboardingAction,
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
          Welcome, {userName}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Complete your student profile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Tell us a bit about your college details before setting up your
          timetable.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="branch"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Branch / Department
        </label>
        <input
          id="branch"
          name="branch"
          type="text"
          required
          placeholder="e.g., Computer Engineering, IT, Mechanical"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="year"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Academic Year
        </label>
        <select
          id="year"
          name="year"
          required
          defaultValue=""
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
          <option value="" disabled>
            Select your year
          </option>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="referralSource"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Where did you hear about this app?
        </label>
        <select
          id="referralSource"
          name="referralSource"
          required
          defaultValue=""
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
          <option value="" disabled>
            Select an option
          </option>
          {REFERRAL_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>

      {state?.error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="mt-1 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Saving...' : 'Complete Registration & Continue'}
      </button>
    </form>
  );
}
