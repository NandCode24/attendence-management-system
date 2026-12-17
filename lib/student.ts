import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export interface StudentProfile {
  user_id: string;
  name: string;
  email: string;
  course: string;
  branch: string;
  year: string;
  referral_source: string;
  onboarding_completed: boolean;
}

export async function getSessionAndProfile() {
  await connection();
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { user: null, profile: null };
  }

  const rows = await sql`
    SELECT user_id, name, email, course, branch, year, referral_source, onboarding_completed
    FROM student_profiles
    WHERE user_id = ${session.user.id}
    LIMIT 1
  `;

  const profile = (rows[0] as StudentProfile | undefined) ?? null;
  return { user: session.user, profile };
}

export async function requireOnboardedUser() {
  const { user, profile } = await getSessionAndProfile();
  if (!user) {
    redirect('/auth/sign-in');
  }
  if (!profile || !profile.onboarding_completed) {
    redirect('/onboarding');
  }
  return { user, profile };
}
