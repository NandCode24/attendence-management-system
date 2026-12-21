'use client';

import { useState } from 'react';
import type { SubjectRecord, ScheduleSlotRecord } from '@/lib/schedule-data';
import { checkTime } from '@/lib/extra-lectures';
import { addExtraLecture } from './attendance/extras';

export function ExtraLectureForm({ date, semesterId, subjects, slots }: {
  date: string; semesterId: string; subjects: SubjectRecord[]; slots: ScheduleSlotRecord[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const choices = subjects.filter(s => s.has_lecture);
  const input = 'mt-1 block w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 dark:bg-zinc-900';
  if (!open) return (
    <button type="button" onClick={() => setOpen(true)}
      className="glass-card rounded-2xl border border-dashed border-blue-400 p-3 text-sm font-semibold text-blue-700 dark:text-blue-300">
      + Add extra lecture
    </button>
  );
  return (
    <form className="glass-card rounded-2xl p-5 text-sm" onSubmit={async event => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const start = String(data.get('start'));
      const end = String(data.get('end'));
      const problem = checkTime(start, end, slots);
      if (problem) return setError(problem);
      setSaving(true);
      try {
        const result = await addExtraLecture(semesterId, date, String(data.get('subject')), start, end);
        setError(result.error);
        if (!result.error) setOpen(false);
      } catch {
        setError('Unable to save. Please try again.');
      } finally {
        setSaving(false);
      }
    }}>
      <h2 className="text-lg font-bold">Extra lecture</h2>
      <p className="mt-1 text-slate-500">Only for {date}. Your weekly timetable stays the same.</p>
      {choices.length ? (
        <div className="my-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <label className="col-span-2">Subject
            <select name="subject" required className={input} defaultValue="">
              <option value="" disabled>Choose subject</option>
              {choices.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
          <label>Start time<input className={input} type="time" name="start" required /></label>
          <label>End time<input className={input} type="time" name="end" required /></label>
        </div>
      ) : <p className="my-4">Add a subject with lectures to your schedule first.</p>}
      {error && <p role="alert" className="mb-3 text-red-600">{error}</p>}
      <div className="flex justify-end gap-4">
        <button type="button" disabled={saving} onClick={() => { setOpen(false); setError(''); }}>Cancel</button>
        <button className="btn-corporate rounded-xl px-4 py-2 font-semibold" disabled={saving || !choices.length}>
          {saving ? 'Saving…' : 'Add lecture'}
        </button>
      </div>
    </form>
  );
}
