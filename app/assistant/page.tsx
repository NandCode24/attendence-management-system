import { Suspense } from 'react';
import { AssistantChat } from '@/components/AssistantChat';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { requireOnboardedUser } from '@/lib/student';

async function AssistantContent() {
  const { profile } = await requireOnboardedUser();

  return (
    <AppShell userName={profile.name}>
      <div className="mx-auto max-w-4xl">
        <div className="glass-card overflow-hidden rounded-3xl">
          <div className="hero-oceanic px-6 py-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/85">
              Smart Bunk &amp; Schedule Planner
            </p>
            <h1 className="mt-1 text-2xl font-bold text-white">
              BMS Attendance Assistant
            </h1>
            <p className="mt-1 text-xs text-white/90 sm:text-sm">
              Ask about your timetable, next week&apos;s bunk margin, or 75%
              recovery plan in English, Hinglish, or Gujarati.
            </p>
          </div>
          <AssistantChat />
        </div>
      </div>
    </AppShell>
  );
}

export default function AssistantPage() {
  return (
    <div className="min-h-screen">
      <Suspense
        fallback={
          <CreativeLoader fullScreen label="Loading BMS Assistant..." />
        }
      >
        <AssistantContent />
      </Suspense>
    </div>
  );
}
