import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { auth } from '@/lib/auth/server';
import { SignInForm } from './SignInForm';

async function SignInGate() {
  await connection();
  const { data: session } = await auth.getSession();
  if (session?.user) {
    redirect('/auth/callback');
  }
  return <SignInForm />;
}

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 dark:bg-zinc-950">
      <Suspense fallback={<SignInForm />}>
        <SignInGate />
      </Suspense>
    </main>
  );
}
