'use client';

import { useActionState } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import { ProgramBranchFields } from '@/components/ProgramBranchFields';
import type { DivisionBatchMap } from '@/lib/admin-data';
import { REFERRAL_OPTIONS } from '@/lib/branches';
import { completeOnboardingAction } from './actions';

export function OnboardingForm({
  userName,
  divisionBatchMap,
}: {
  userName: string;
  divisionBatchMap?: DivisionBatchMap;
}) {
  const [state, formAction, isPending] = useActionState(
    completeOnboardingAction,
    null
  );

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#2563EB] dark:text-[#60EFFF]">
          Welcome, {userName}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Complete your student profile
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
          Select your course, branch, academic year, and current semester dates
          before setting up your timetable.
        </p>
      </div>

      <ProgramBranchFields divisionBatchMap={divisionBatchMap} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="semesterStartDate"
            className="text-sm font-medium text-slate-800 dark:text-zinc-200"
          >
            Semester Start Date
          </label>
          <input
            id="semesterStartDate"
            name="semesterStartDate"
            type="date"
            required
            className="w-full rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="semesterEndDate"
            className="text-sm font-medium text-slate-800 dark:text-zinc-200"
          >
            Semester End Date
          </label>
          <input
            id="semesterEndDate"
            name="semesterEndDate"
            type="date"
            required
            className="w-full rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
          />
        </div>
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
          className="w-full rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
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
        <div className="badge-absent rounded-xl px-3.5 py-2.5 text-sm font-medium shadow-xs">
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
