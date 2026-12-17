'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export type OnboardingState = { error: string } | null;

export async function completeOnboardingAction(
  _prevState: OnboardingState,
  formData: FormData
): Promise<OnboardingState> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const branch = (formData.get('branch') as string | null)?.trim() ?? '';
  const year = (formData.get('year') as string | null)?.trim() ?? '';
  const referralSource =
    (formData.get('referralSource') as string | null)?.trim() ?? '';

  if (!branch || !year || !referralSource) {
    return { error: 'Please fill in all fields to complete registration.' };
  }

  const name = session.user.name || session.user.email.split('@')[0] || 'Student';

  await sql`
    INSERT INTO student_profiles (
      user_id, name, email, branch, year, referral_source, onboarding_completed
    )
    VALUES (
      ${session.user.id},
      ${name},
      ${session.user.email},
      ${branch},
      ${year},
      ${referralSource},
      true
    )
    ON CONFLICT (user_id) DO UPDATE SET
      branch = EXCLUDED.branch,
      year = EXCLUDED.year,
      referral_source = EXCLUDED.referral_source,
      onboarding_completed = true,
      updated_at = now()
  `;

  redirect('/schedule');
}
