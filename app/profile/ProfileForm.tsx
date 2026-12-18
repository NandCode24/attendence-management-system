'use client';

import { useActionState, useState, useTransition } from 'react';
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
  const [showResetPanel, setShowResetPanel] = useState(false);
  const [newStartDate, setNewStartDate] = useState('');
  const [newEndDate, setNewEndDate] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  function handleConfirmReset(e: React.FormEvent) {
    e.preventDefault();
    setResetError(null);

    if (!newStartDate || !newEndDate) {
      setResetError('Please enter both new semester start and end dates.');
      return;
    }
    if (newEndDate <= newStartDate) {
      setResetError('Semester end date must be after semester start date.');
      return;
    }

    startResetTransition(async () => {
      const res = await resetSemesterAction(newStartDate, newEndDate);
      if (res?.error) {
        setResetError(res.error);
      }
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
          Starting a new semester? Reset your current timetable and set your new
          semester start and end dates.
        </p>

        {!showResetPanel ? (
          <button
            type="button"
            disabled={!hasActiveSchedule}
            onClick={() => {
              setResetError(null);
              setShowResetPanel(true);
            }}
            className="badge-absent mt-4 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {hasActiveSchedule
              ? 'Reset Schedule for New Semester'
              : 'No Active Schedule to Reset'}
          </button>
        ) : (
          <form
            onSubmit={handleConfirmReset}
            className="mt-4 flex flex-col gap-4 rounded-2xl border border-red-300/60 bg-red-50/60 p-4 dark:border-red-900/50 dark:bg-red-950/20"
          >
            <p className="text-xs font-semibold text-red-800 dark:text-red-300">
              Enter your new semester dates to archive the current timetable and
              start fresh:
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="newSemStart"
                  className="text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  New Semester Start Date
                </label>
                <input
                  id="newSemStart"
                  type="date"
                  required
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="newSemEnd"
                  className="text-xs font-medium text-slate-700 dark:text-zinc-300"
                >
                  New Semester End Date
                </label>
                <input
                  id="newSemEnd"
                  type="date"
                  required
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>

            {resetError && (
              <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                {resetError}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={isResetPending}
                className="badge-absent flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition hover:brightness-105 disabled:opacity-60"
              >
                {isResetPending && <ButtonSpinner />}
                {isResetPending
                  ? 'Resetting...'
                  : 'Confirm Reset & Set New Schedule'}
              </button>
              <button
                type="button"
                disabled={isResetPending}
                onClick={() => setShowResetPanel(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
