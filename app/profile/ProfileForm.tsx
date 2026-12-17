'use client';

import { useActionState } from 'react';
import type { StudentProfile } from '@/lib/student';
import { updateProfileAction } from './actions';

const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Other'];
const REFERRAL_OPTIONS = [
  'Friend or Classmate',
  'College WhatsApp / Discord Group',
  'Instagram / Social Media',
  'Google Search',
  'YouTube',
  'Other',
];

export function ProfileForm({ profile }: { profile: StudentProfile }) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="email"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Email address
        </label>
        <input
          id="email"
          type="email"
          value={profile.email}
          disabled
          className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="name"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Full name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          defaultValue={profile.name}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        />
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
          defaultValue={profile.branch}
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
          defaultValue={profile.year}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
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
          defaultValue={profile.referral_source}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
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

      {state?.success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300">
          {state.success}
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="mt-1 w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? 'Saving changes...' : 'Save Profile'}
      </button>
    </form>
  );
}
