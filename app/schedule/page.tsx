import { Suspense } from 'react';
import { CreativeLoader } from '@/components/Loader';
import { AppShell } from '@/components/Navbar';
import { getActiveSchedule } from '@/lib/schedule-data';
import { requireOnboardedUser } from '@/lib/student';
import { ScheduleBuilder } from './ScheduleBuilder';

async function ScheduleContent() {
  const { user, profile } = await requireOnboardedUser();
  const { semester, subjects, dayConfigs, slots, examPeriods } =
    await getActiveSchedule(user.id);

  return (
    <AppShell userName={profile.name}>
      <ScheduleBuilder
        existingSemester={semester}
        existingSubjects={subjects}
        existingDayConfigs={dayConfigs}
        existingSlots={slots}
        existingExamPeriods={examPeriods}
        defaultStartDate={profile.semester_start_date}
        defaultEndDate={profile.semester_end_date}
      />
    </AppShell>
  );
}

export default function SchedulePage() {
  return (
    <div className="min-h-screen">
      <Suspense fallback={<CreativeLoader fullScreen label="Loading schedule..." />}>
        <ScheduleContent />
      </Suspense>
    </div>
  );
}
