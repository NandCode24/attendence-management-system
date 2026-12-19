'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export type OnboardingState = { error: string } | null;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function completeOnboardingAction(
  _prevState: OnboardingState,
  formData: FormData
): Promise<OnboardingState> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const courseChoice = (formData.get('course') as string | null)?.trim() ?? '';
  const customCourse =
    (formData.get('customCourse') as string | null)?.trim() ?? '';
  const branchChoice = (formData.get('branch') as string | null)?.trim() ?? '';
  const customBranch =
    (formData.get('customBranch') as string | null)?.trim() ?? '';
  const yearChoice = (formData.get('year') as string | null)?.trim() ?? '';
  const customYearNum =
    (formData.get('customYearNumber') as string | null)?.trim() ?? '';
  const division =
    (formData.get('division') as string | null)?.trim() ?? '';
  const batch =
    (formData.get('batch') as string | null)?.trim() ?? '';
  const referralSource =
    (formData.get('referralSource') as string | null)?.trim() ?? '';
  const semesterStartDate =
    (formData.get('semesterStartDate') as string | null)?.trim() ?? '';
  const semesterEndDate =
    (formData.get('semesterEndDate') as string | null)?.trim() ?? '';

  const course = courseChoice === 'Other' ? customCourse : courseChoice;
  const branch = branchChoice === 'Other' ? customBranch : branchChoice;
  const year =
    yearChoice === 'Other'
      ? customYearNum
        ? `Year ${customYearNum}`
        : ''
      : yearChoice;

  if (
    !course ||
    !branch ||
    !year ||
    !referralSource ||
    !semesterStartDate ||
    !semesterEndDate
  ) {
    return { error: 'Please fill in all fields to complete registration.' };
  }

  if (!DATE_RE.test(semesterStartDate) || !DATE_RE.test(semesterEndDate)) {
    return { error: 'Please enter valid semester start and end dates.' };
  }

  if (semesterEndDate <= semesterStartDate) {
    return {
      error: 'Semester end date must be after semester start date.',
    };
  }

  if (
    course.length > 100 ||
    branch.length > 100 ||
    year.length > 30 ||
    division.length > 30 ||
    batch.length > 20 ||
    referralSource.length > 100
  ) {
    return { error: 'Input length exceeds allowed limit.' };
  }

  const name =
    session.user.name || session.user.email.split('@')[0] || 'Student';

  await sql`
    INSERT INTO student_profiles (
      user_id, name, email, course, branch, year, division, batch, referral_source,
      semester_start_date, semester_end_date, onboarding_completed
    )
    VALUES (
      ${session.user.id},
      ${name.slice(0, 100)},
      ${session.user.email},
      ${course},
      ${branch},
      ${year},
      ${division},
      ${batch},
      ${referralSource},
      ${semesterStartDate}::date,
      ${semesterEndDate}::date,
      true
    )
    ON CONFLICT (user_id) DO UPDATE SET
      course = EXCLUDED.course,
      branch = EXCLUDED.branch,
      year = EXCLUDED.year,
      division = EXCLUDED.division,
      batch = EXCLUDED.batch,
      referral_source = EXCLUDED.referral_source,
      semester_start_date = EXCLUDED.semester_start_date,
      semester_end_date = EXCLUDED.semester_end_date,
      onboarding_completed = true,
      updated_at = now()
  `;

  redirect('/schedule');
}
