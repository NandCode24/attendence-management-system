'use client';

import { useState } from 'react';
import {
  COURSE_CATALOG,
  FACULTY_NAMES,
  getBranchesForCourse,
  OTHER_YEAR_NUMBERS,
  YEAR_OPTIONS,
} from '@/lib/branches';

export function ProgramBranchFields({
  initialCourse = '',
  initialBranch = '',
  initialYear = '',
}: {
  initialCourse?: string;
  initialBranch?: string;
  initialYear?: string;
}) {
  const isKnownCourse =
    Boolean(initialCourse) &&
    COURSE_CATALOG.some((c) => c.course === initialCourse && c.course !== 'Other');

  const [selectedCourse, setSelectedCourse] = useState(
    initialCourse ? (isKnownCourse ? initialCourse : 'Other') : ''
  );
  const [customCourse, setCustomCourse] = useState(
    initialCourse && !isKnownCourse ? initialCourse : ''
  );

  const availableBranches = selectedCourse
    ? getBranchesForCourse(selectedCourse)
    : [];

  const isKnownBranch =
    Boolean(initialBranch) &&
    availableBranches.includes(initialBranch) &&
    initialBranch !== 'Other';

  const [selectedBranch, setSelectedBranch] = useState(
    initialBranch ? (isKnownBranch ? initialBranch : 'Other') : ''
  );
  const [customBranch, setCustomBranch] = useState(
    initialBranch && !isKnownBranch ? initialBranch : ''
  );

  const isKnownYear =
    Boolean(initialYear) &&
    (YEAR_OPTIONS as readonly string[]).includes(initialYear) &&
    initialYear !== 'Other';

  const [selectedYear, setSelectedYear] = useState(
    initialYear ? (isKnownYear ? initialYear : 'Other') : ''
  );
  const parsedCustomYear = initialYear.replace(/^Year\s+/i, '');

  function handleCourseChange(nextCourse: string) {
    setSelectedCourse(nextCourse);
    const nextBranches = getBranchesForCourse(nextCourse);
    if (nextCourse === 'Other') {
      setSelectedBranch('Other');
    } else if (nextBranches.length === 2 && nextBranches[1] === 'Other') {
      // Auto-select the single standard branch when only 1 + Other exists
      setSelectedBranch(nextBranches[0]);
    } else {
      setSelectedBranch('');
    }
  }

  return (
    <>
      {/* Course / Program */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="course"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Course / Program
        </label>
        <select
          id="course"
          name="course"
          required
          value={selectedCourse}
          onChange={(e) => handleCourseChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
          <option value="" disabled>
            Select your course (e.g., B.Tech, M.Tech, BCA, MBBS)
          </option>
          {FACULTY_NAMES.map((faculty) => {
            const courses = COURSE_CATALOG.filter((c) => c.faculty === faculty);
            return (
              <optgroup key={faculty} label={faculty}>
                {courses.map((c) => (
                  <option key={c.course} value={c.course}>
                    {c.course}
                  </option>
                ))}
              </optgroup>
            );
          })}
        </select>
      </div>

      {selectedCourse === 'Other' && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="customCourse"
            className="text-sm font-medium text-slate-800 dark:text-zinc-200"
          >
            Enter your Course / Program name
          </label>
          <input
            id="customCourse"
            name="customCourse"
            type="text"
            required
            maxLength={100}
            value={customCourse}
            onChange={(e) => setCustomCourse(e.target.value)}
            placeholder="e.g., B.Sc., B.Arch, LLB"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
          />
        </div>
      )}

      {/* Branch / Specialization */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="branch"
          className="text-sm font-medium text-slate-800 dark:text-zinc-200"
        >
          Branch / Department / Specialization
        </label>
        <select
          id="branch"
          name="branch"
          required
          disabled={!selectedCourse}
          value={selectedBranch}
          onChange={(e) => setSelectedBranch(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
          <option value="" disabled>
            {selectedCourse ? 'Select your branch' : 'Select a course first'}
          </option>
          {availableBranches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </div>

      {selectedBranch === 'Other' && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="customBranch"
            className="text-sm font-medium text-slate-800 dark:text-zinc-200"
          >
            Enter your Branch / Specialization name
          </label>
          <input
            id="customBranch"
            name="customBranch"
            type="text"
            required
            maxLength={100}
            value={customBranch}
            onChange={(e) => setCustomBranch(e.target.value)}
            placeholder="e.g., Aerospace Engineering, Cardiology"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
          />
        </div>
      )}

      {/* Year */}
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
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
        >
          <option value="" disabled>
            Select your year
          </option>
          {YEAR_OPTIONS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {selectedYear === 'Other' && (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="customYearNumber"
            className="text-sm font-medium text-slate-800 dark:text-zinc-200"
          >
            Choose Number of Years
          </label>
          <select
            id="customYearNumber"
            name="customYearNumber"
            required
            defaultValue={
              OTHER_YEAR_NUMBERS.includes(Number(parsedCustomYear) as 1)
                ? parsedCustomYear
                : ''
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-indigo-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-indigo-400"
          >
            <option value="" disabled>
              Select year number
            </option>
            {OTHER_YEAR_NUMBERS.map((n) => (
              <option key={n} value={String(n)}>
                Year {n}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
