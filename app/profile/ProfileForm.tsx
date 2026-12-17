'use client';

import { useActionState, useTransition } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import { ProgramBranchFields } from '@/components/ProgramBranchFields';
import type { StudentProfile } from '@/lib/student';
import { resetSemesterAction } from '@/app/schedule/actions';
import { updateProfileAction } from './actions';

export function ProfileForm({
  profile,
  hasActiveSchedule,
}: {
  profile: StudentProfile;
  hasActiveSchedule: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    null
  );
  const [isResetPending, startResetTransition] = useTransition();

  function handleResetSemester() {
    if (
      !window.confirm(
        'Reset your current semester schedule and start fresh? This will archive your current schedule so you can set up a new semester.'
      )
    ) {
      return;
    }
    startResetTransition(async () => {
      await resetSemesterAction();
    });
  }

  return (
    <div className="flex flex-col gap-8">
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
            className="w-full cursor-not-allowed rounded-xl border border-slate-200/80 bg-slate-100/70 px-3 py-2.5 text-sm text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400"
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
            maxLength={100}
            defaultValue={profile.name}
            className="w-full rounded-xl border border-slate-300 bg-white/90 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#2563EB] dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
          />
        </div>

        <ProgramBranchFields
          initialCourse={profile.course}
          initialBranch={profile.branch}
          initialYear={profile.year}
        />

        {state?.error && (
          <div className="badge-absent rounded-xl px-3.5 py-2.5 text-sm font-medium shadow-xs">
            {state.error}
          </div>
        )}

        {state?.success && (
          <div className="badge-present rounded-xl px-3.5 py-2.5 text-sm font-medium shadow-xs">
            {state.success}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="btn-corporate mt-1 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending && <ButtonSpinner />}
          {isPending ? 'Saving changes...' : 'Save Profile'}
        </button>
      </form>

      {/* New Semester / Reset Schedule section — ONLY in Profile */}
      <div className="border-t border-slate-200/70 pt-6 dark:border-zinc-800">
        <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          Semester Management
        </h2>
        <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
          Starting a new semester? Reset your current timetable here so you can
          set up a fresh schedule.
        </p>
        <button
          type="button"
          disabled={!hasActiveSchedule || isResetPending}
          onClick={handleResetSemester}
          className="badge-absent mt-4 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isResetPending && <ButtonSpinner />}
          {isResetPending
            ? 'Resetting Schedule...'
            : hasActiveSchedule
              ? 'Reset Schedule for New Semester'
              : 'No Active Schedule to Reset'}
        </button>
      </div>
    </div>
  );
}
