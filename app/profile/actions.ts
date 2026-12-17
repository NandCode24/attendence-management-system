'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export type ProfileActionState = {
  error?: string;
  success?: string;
} | null;

export async function updateProfileAction(
  _prevState: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect('/auth/sign-in');
  }

  const name = (formData.get('name') as string | null)?.trim() ?? '';
  const branch = (formData.get('branch') as string | null)?.trim() ?? '';
  const year = (formData.get('year') as string | null)?.trim() ?? '';
  const referralSource =
    (formData.get('referralSource') as string | null)?.trim() ?? '';

  if (!name || !branch || !year || !referralSource) {
    return { error: 'All fields are required.' };
  }

  await sql`
    UPDATE student_profiles
    SET
      name = ${name},
      branch = ${branch},
      year = ${year},
      referral_source = ${referralSource},
      updated_at = now()
    WHERE user_id = ${session.user.id}
  `;

  revalidatePath('/profile');
  revalidatePath('/');
  return { success: 'Profile updated successfully.' };
}
