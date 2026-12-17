'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { sql } from '@/lib/db';

export type AuthActionState = { error: string } | null;

export async function signUpWithEmail(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const name = (formData.get('name') as string | null)?.trim() ?? '';
  const email = (formData.get('email') as string | null)?.trim() ?? '';
  const password = (formData.get('password') as string | null) ?? '';

  if (!name || !email || !password) {
    return { error: 'Name, email, and password are required.' };
  }

  const { error } = await auth.signUp.email({
    name,
    email,
    password,
  });

  if (error) {
    return { error: error.message || 'Failed to create account.' };
  }

  redirect('/onboarding');
}

export async function signInWithEmail(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = (formData.get('email') as string | null)?.trim() ?? '';
  const password = (formData.get('password') as string | null) ?? '';

  if (!email || !password) {
    return { error: 'Email and password are required.' };
  }

  const { data, error } = await auth.signIn.email({
    email,
    password,
  });

  if (error) {
    return { error: error.message || 'Failed to sign in. Please try again.' };
  }

  const userId = data?.user?.id;
  if (userId) {
    const rows = await sql`
      SELECT onboarding_completed
      FROM student_profiles
      WHERE user_id = ${userId}
      LIMIT 1
    `;
    const completed = Boolean(rows[0]?.onboarding_completed);
    if (!completed) {
      redirect('/onboarding');
    }
  }

  redirect('/');
}

export async function signOutAction() {
  await auth.signOut();
  redirect('/');
}
