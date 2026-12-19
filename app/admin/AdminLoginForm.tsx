'use client';

import { useActionState } from 'react';
import { ButtonSpinner } from '@/components/Loader';
import { adminLoginAction } from './actions';

export function AdminLoginForm() {
  const [state, formAction, isPending] = useActionState(adminLoginAction, null);

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="glass-card w-full max-w-md rounded-3xl p-6 shadow-xl sm:p-8">
        <div className="mb-6 text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1E3A8A] to-[#2563EB] text-sm font-extrabold text-white shadow-md">
            BMS
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Admin Control Panel
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
            Sign in with your administrator credentials to manage users,
            analytics, and department timetables.
          </p>
        </div>

        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="adminId"
              className="text-sm font-medium text-slate-800 dark:text-zinc-200"
            >
              Admin ID
            </label>
            <input
              id="adminId"
              name="adminId"
              type="text"
              required
              autoComplete="username"
              placeholder="Enter Admin ID"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#2563EB] sm:text-sm dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="password"
              className="text-sm font-medium text-slate-800 dark:text-zinc-200"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter Admin Password"
              className="h-11 w-full rounded-xl border border-slate-300 bg-white/90 px-3.5 text-base text-slate-900 outline-none transition focus:border-[#2563EB] sm:text-sm dark:border-zinc-700 dark:bg-zinc-950/80 dark:text-zinc-100 dark:focus:border-[#60EFFF]"
            />
          </div>

          {state?.error && (
            <div className="badge-absent rounded-xl px-3.5 py-2.5 text-sm font-medium shadow-xs">
              {state.error}
            </div>
          )}

          <button
            type="submit"
            disabled={isPending}
            className="btn-corporate mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            {isPending && <ButtonSpinner />}
            {isPending ? 'Verifying...' : 'Sign In to Admin Panel'}
          </button>
        </form>
      </div>
    </div>
  );
}
