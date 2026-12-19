import { Suspense } from 'react';
import { connection } from 'next/server';
import { CreativeLoader } from '@/components/Loader';
import { isAdminAuthenticated } from '@/lib/admin-auth';
import { getAdminDashboardData } from '@/lib/admin-data';
import { AdminDashboardClient } from './AdminDashboardClient';
import { AdminLoginForm } from './AdminLoginForm';

async function AdminContent() {
  await connection();
  const isAuthed = await isAdminAuthenticated();
  if (!isAuthed) {
    return <AdminLoginForm />;
  }

  const data = await getAdminDashboardData();
  return <AdminDashboardClient data={data} />;
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={<CreativeLoader fullScreen label="Loading Admin Panel..." />}
    >
      <AdminContent />
    </Suspense>
  );
}
