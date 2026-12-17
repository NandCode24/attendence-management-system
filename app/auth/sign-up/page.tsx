import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { auth } from '@/lib/auth/server';
import { SignUpForm } from './SignUpForm';

async function SignUpGate() {
  await connection();
  const { data: session } = await auth.getSession();
  if (session?.user) {
    redirect('/auth/callback');
  }
  return <SignUpForm />;
}

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-zinc-950">
      <Suspense fallback={<SignUpForm />}>
        <SignUpGate />
      </Suspense>
    </main>
  );
}
