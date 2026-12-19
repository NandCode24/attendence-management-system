'use client';

import { useMemo, useState } from 'react';
import { useTheme } from '@/components/ThemeProvider';
import type { AdminDashboardData } from '@/lib/admin-data';
import { adminLogoutAction } from './actions';
import { ActivityLineChart, DepartmentPieChart } from './AdminCharts';
import { AdminTimetableManager } from './AdminTimetableManager';

type AdminTab = 'overview' | 'users' | 'schedules';

export function AdminDashboardClient({
  data,
}: {
  data: AdminDashboardData;
}) {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState('ALL');

  const uniqueBranches = useMemo(() => {
    const set = new Set<string>();
    for (const u of data.users) {
      if (u.branch) set.add(u.branch);
    }
    return Array.from(set).sort();
  }, [data.users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.users.filter((u) => {
      if (branchFilter !== 'ALL' && u.branch !== branchFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.branch.toLowerCase().includes(q) ||
        u.course.toLowerCase().includes(q) ||
        u.division.toLowerCase().includes(q) ||
        u.batch.toLowerCase().includes(q)
      );
    });
  }, [data.users, searchQuery, branchFilter]);

  return (
    <div className="min-h-screen pb-12">
      {/* Admin Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/15 bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] text-white shadow-md backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-xs font-extrabold">
              BMS
            </span>
            <div>
              <p className="text-sm font-bold leading-tight sm:text-base">
                Admin Control Panel
              </p>
              <p className="text-[11px] text-white/80">
                Analytics, Users &amp; Department Timetables
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-white/25 bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Tab Navigation */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'overview', label: 'Overview & Analytics' },
            { id: 'users', label: `All Users (${data.totalUsers})` },
            {
              id: 'schedules',
              label: `Divisions & Schedules (${data.templates.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`min-h-[42px] shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === tab.id
                  ? 'btn-corporate shadow-sm'
                  : 'glass-card text-slate-700 hover:bg-white dark:text-zinc-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="flex flex-col gap-6">
            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="hero-oceanic rounded-2xl p-5 text-white shadow-md">
                <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                  Total Registered Users
                </p>
                <p className="mt-2 text-3xl font-extrabold">
                  {data.totalUsers}
                </p>
                <p className="mt-1 text-xs text-white/85">
                  {data.onboardedUsers} completed onboarding
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Active Timetables
                </p>
                <p className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-zinc-100">
                  {data.activeScheduleUsers}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Students tracking daily attendance
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 sm:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Most Active Department
                </p>
                <p className="mt-2 truncate text-xl font-bold text-[#1E3A8A] dark:text-[#60EFFF]">
                  {data.topDepartment?.branch ?? 'No data yet'}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400">
                  {data.topDepartment
                    ? `${data.topDepartment.count} student${data.topDepartment.count === 1 ? '' : 's'} (${data.topDepartment.percentage}% of all users)`
                    : 'Waiting for first student onboarding'}
                </p>
              </div>
            </div>

            {/* Pie Chart + Line Chart */}
            <div className="grid gap-6 lg:grid-cols-2">
              <DepartmentPieChart
                stats={data.departmentStats}
                totalUsers={data.totalUsers}
              />
              <ActivityLineChart series={data.growthSeries} />
            </div>

            {/* Referral Sources (Admin Only Reference) */}
            <div className="glass-card rounded-2xl p-5 sm:p-6">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Referral Sources (&quot;Where did you hear about this app?&quot;)
              </h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {data.referralStats.map((r) => (
                  <div
                    key={r.source}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-white/75 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/70"
                  >
                    <span className="font-medium text-slate-800 dark:text-zinc-200">
                      {r.source}
                    </span>
                    <span className="rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 font-bold text-[#2563EB] dark:text-[#60EFFF]">
                      {r.count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* USERS DIRECTORY TAB */}
        {activeTab === 'users' && (
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-4 sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, email, branch, div, or batch..."
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 outline-none focus:border-[#2563EB] sm:h-10 sm:max-w-sm sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 sm:h-10 sm:w-auto sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                <option value="ALL">All Departments ({data.totalUsers})</option>
                {uniqueBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile User Cards */}
            <div className="flex flex-col gap-3 md:hidden">
              {filteredUsers.map((u) => (
                <div
                  key={u.user_id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/80 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-950/75"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {u.name}
                      </p>
                      <p className="truncate text-slate-500 dark:text-zinc-400">
                        {u.email}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        u.has_active_schedule
                          ? 'badge-present'
                          : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                      }`}
                    >
                      {u.has_active_schedule
                        ? u.active_semester_name ?? 'Active'
                        : 'Not Set'}
                    </span>
                  </div>
                  <p className="font-medium text-slate-800 dark:text-zinc-200">
                    {u.course || '—'} · {u.branch || '—'}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-600 dark:text-zinc-400">
                    <span>
                      {u.year || '—'}
                      {u.division ? ` · Div ${u.division}` : ''}
                      {u.batch ? ` · ${u.batch}` : ''}
                    </span>
                    {u.semester_start_date && (
                      <span>
                        {u.semester_start_date} → {u.semester_end_date ?? '?'}
                      </span>
                    )}
                    {u.referral_source && <span>Via: {u.referral_source}</span>}
                  </div>
                </div>
              ))}
              {filteredUsers.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-500 dark:text-zinc-400">
                  No students match your search or department filter.
                </p>
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-2.5 pr-3">Student</th>
                    <th className="py-2.5 pr-3">Course &amp; Branch</th>
                    <th className="py-2.5 pr-3">Year / Div / Batch</th>
                    <th className="py-2.5 pr-3">Semester Dates</th>
                    <th className="py-2.5 pr-3">Referral</th>
                    <th className="py-2.5">Schedule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-zinc-800/70">
                  {filteredUsers.map((u) => (
                    <tr key={u.user_id} className="align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-slate-900 dark:text-zinc-100">
                          {u.name}
                        </p>
                        <p className="text-slate-500 dark:text-zinc-400">
                          {u.email}
                        </p>
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-slate-800 dark:text-zinc-200">
                          {u.course || '—'}
                        </p>
                        <p className="text-slate-500 dark:text-zinc-400">
                          {u.branch || '—'}
                        </p>
                      </td>
                      <td className="py-3 pr-3 text-slate-700 dark:text-zinc-300">
                        {u.year || '—'}
                        {u.division ? ` · Div ${u.division}` : ''}
                        {u.batch ? ` · ${u.batch}` : ''}
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-zinc-400">
                        {u.semester_start_date
                          ? `${u.semester_start_date} → ${u.semester_end_date ?? '?'}`
                          : '—'}
                      </td>
                      <td className="py-3 pr-3 text-slate-600 dark:text-zinc-400">
                        {u.referral_source || '—'}
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            u.has_active_schedule
                              ? 'badge-present'
                              : 'bg-slate-200 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400'
                          }`}
                        >
                          {u.has_active_schedule
                            ? u.active_semester_name ?? 'Active'
                            : 'Not Set'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-sm text-slate-500 dark:text-zinc-400"
                      >
                        No students match your search or department filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* DIVISIONS & SCHEDULES TAB */}
        {activeTab === 'schedules' && (
          <AdminTimetableManager templates={data.templates} />
        )}
      </main>
    </div>
  );
}
