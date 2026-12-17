'use client';

import { useActionState } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import { ProgramBranchFields } from '@/components/ProgramBranchFields';
import { REFERRAL_OPTIONS } from '@/lib/branches';
import { completeOnboardingAction } from './actions';

export function OnboardingForm({ userName }: { userName: string }) {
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
          Select your course, branch, and academic year before setting up your
          timetable.
        </p>
      </div>

      <ProgramBranchFields />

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
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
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
        className="btn-corporate mt-1 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending && <ButtonSpinner />}
        {isPending ? 'Saving...' : 'Complete Registration & Continue'}
      </button>
    </form>
  );
}
