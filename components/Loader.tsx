'use client';

import { useEffect, useState } from 'react';
import { ATTENDANCE_MEMES, type AttendanceMeme } from '@/lib/memes';

const QUEUE_KEY = 'bms_meme_cycle_queue';

function getNextMemeFromCycle(): AttendanceMeme {
  let queue: number[] = [];
  try {
    const raw = sessionStorage.getItem(QUEUE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        queue = parsed.filter(
          (n) => typeof n === 'number' && n >= 0 && n < ATTENDANCE_MEMES.length
        );
      }
    }
  } catch {
    queue = [];
  }

  // When the entire cycle of 110 memes is exhausted, reshuffle a fresh cycle
  if (queue.length === 0) {
    queue = Array.from({ length: ATTENDANCE_MEMES.length }, (_, i) => i);
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
  }

  const nextIdx = queue.pop()!;
  try {
    sessionStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }

  return ATTENDANCE_MEMES[nextIdx];
}

export function CreativeLoader({
  label = 'Loading...',
  fullScreen = false,
}: {
  label?: string;
  fullScreen?: boolean;
}) {
  const [meme, setMeme] = useState<AttendanceMeme>(ATTENDANCE_MEMES[0]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMeme(getNextMemeFromCycle());
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-5 px-4 ${
        fullScreen ? 'min-h-[70vh]' : 'py-14'
      }`}
    >
      {/* Simple clean spinner */}
      <div className="h-9 w-9 animate-spin rounded-full border-3 border-slate-200 border-t-[#2563EB] dark:border-zinc-800 dark:border-t-[#60EFFF]" />

      {/* Attendance Meme Card */}
      <div className="glass-card max-w-md rounded-2xl px-5 py-4 text-center">
        <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] dark:text-[#60EFFF]">
          {meme.top}
        </p>
        <p className="mt-1.5 text-sm font-medium text-slate-700 dark:text-zinc-200">
          {meme.bottom}
        </p>
      </div>

      <p className="text-xs font-medium text-slate-500 dark:text-zinc-400">
        {label}
      </p>
    </div>
  );
}

export function ButtonSpinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}
